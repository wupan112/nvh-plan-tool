const express = require('express');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 8080; // FaaS expects port 8080

app.use(express.json());
app.use(express.static('public'));
app.use('/css', express.static('css'));
app.use('/js', express.static('js'));

// 在 FaaS 环境中使用 /tmp 目录（可写），本地开发使用 data 目录
const isFaaS = process.env.FAAS_ENV || process.env.NODE_ENV === 'production';
const DATA_DIR = isFaaS ? '/tmp/data' : path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'plans.json');

console.log(`数据目录: ${DATA_DIR}`);
console.log(`FaaS 环境: ${isFaaS ? '是' : '否'}`);

// 确保数据目录和文件存在
try {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        console.log(`已创建数据目录: ${DATA_DIR}`);
    }
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify({ plans: [] }));
        console.log(`已创建数据文件: ${DATA_FILE}`);
    }
} catch (error) {
    console.error('初始化数据目录失败:', error);
    // 继续运行，使用内存存储
}

// 读取数据
function readData() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return { plans: [] };
    }
}

// 保存数据
function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// REST API
app.get('/api/plans', (req, res) => {
    const data = readData();
    res.json(data.plans);
});

app.post('/api/plans', (req, res) => {
    const data = readData();
    const newPlan = {
        id: uuidv4(),
        ...req.body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    data.plans.push(newPlan);
    saveData(data);

    // 广播更新
    broadcastUpdate({ type: 'plan_created', plan: newPlan });

    res.json(newPlan);
});

app.put('/api/plans/:id', (req, res) => {
    const data = readData();
    const index = data.plans.findIndex(p => p.id === req.params.id);

    if (index === -1) {
        return res.status(404).json({ error: 'Plan not found' });
    }

    data.plans[index] = {
        ...data.plans[index],
        ...req.body,
        id: req.params.id,
        updatedAt: new Date().toISOString()
    };

    saveData(data);

    // 广播更新
    broadcastUpdate({ type: 'plan_updated', plan: data.plans[index] });

    res.json(data.plans[index]);
});

app.delete('/api/plans/:id', (req, res) => {
    const data = readData();
    const index = data.plans.findIndex(p => p.id === req.params.id);

    if (index === -1) {
        return res.status(404).json({ error: 'Plan not found' });
    }

    data.plans.splice(index, 1);
    saveData(data);

    // 广播更新
    broadcastUpdate({ type: 'plan_deleted', id: req.params.id });

    res.json({ success: true });
});

// 子计划API
app.post('/api/plans/:id/subplans', (req, res) => {
    const data = readData();
    const plan = data.plans.find(p => p.id === req.params.id);

    if (!plan) {
        return res.status(404).json({ error: 'Plan not found' });
    }

    if (!plan.subPlans) {
        plan.subPlans = [];
    }

    const newSubPlan = {
        id: uuidv4(),
        ...req.body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    plan.subPlans.push(newSubPlan);
    plan.updatedAt = new Date().toISOString();
    saveData(data);

    broadcastUpdate({ type: 'subplan_created', planId: req.params.id, subPlan: newSubPlan });

    res.json(newSubPlan);
});

app.put('/api/plans/:planId/subplans/:subId', (req, res) => {
    const data = readData();
    const plan = data.plans.find(p => p.id === req.params.planId);

    if (!plan || !plan.subPlans) {
        return res.status(404).json({ error: 'Plan not found' });
    }

    const subIndex = plan.subPlans.findIndex(s => s.id === req.params.subId);
    if (subIndex === -1) {
        return res.status(404).json({ error: 'SubPlan not found' });
    }

    plan.subPlans[subIndex] = {
        ...plan.subPlans[subIndex],
        ...req.body,
        id: req.params.subId,
        updatedAt: new Date().toISOString()
    };

    plan.updatedAt = new Date().toISOString();
    saveData(data);

    broadcastUpdate({ type: 'subplan_updated', planId: req.params.planId, subPlan: plan.subPlans[subIndex] });

    res.json(plan.subPlans[subIndex]);
});

app.delete('/api/plans/:planId/subplans/:subId', (req, res) => {
    const data = readData();
    const plan = data.plans.find(p => p.id === req.params.planId);

    if (!plan || !plan.subPlans) {
        return res.status(404).json({ error: 'Plan not found' });
    }

    const subIndex = plan.subPlans.findIndex(s => s.id === req.params.subId);
    if (subIndex === -1) {
        return res.status(404).json({ error: 'SubPlan not found' });
    }

    plan.subPlans.splice(subIndex, 1);
    plan.updatedAt = new Date().toISOString();
    saveData(data);

    broadcastUpdate({ type: 'subplan_deleted', planId: req.params.planId, subId: req.params.subId });

    res.json({ success: true });
});

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`NVH计划工具服务器运行在端口 ${PORT}`);
});

// WebSocket 服务器用于实时协作
const wss = new WebSocket.Server({ server });

const clients = new Set();

wss.on('connection', (ws) => {
    clients.add(ws);
    console.log('新客户端连接，当前连接数:', clients.size);

    ws.on('close', () => {
        clients.delete(ws);
        console.log('客户端断开，当前连接数:', clients.size);
    });
});

function broadcastUpdate(message) {
    const data = JSON.stringify(message);
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(data);
        }
    });
}
