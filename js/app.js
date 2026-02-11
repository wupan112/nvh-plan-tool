// 全局状态
let plans = [];
let filteredPlans = [];
let currentView = 'gantt';
let ws = null;
let selectedPlanIds = new Set(); // 存储选中的计划ID

// WebSocket连接
function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${window.location.host}`);

    ws.onopen = () => {
        console.log('WebSocket连接已建立');
        updateConnectionStatus(true);
    };

    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleWebSocketMessage(message);
    };

    ws.onclose = () => {
        console.log('WebSocket连接已关闭');
        updateConnectionStatus(false);
        setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = (error) => {
        console.error('WebSocket错误:', error);
    };
}

function updateConnectionStatus(connected) {
    const statusDot = document.getElementById('connectionStatus');
    const statusText = document.getElementById('connectionText');

    if (connected) {
        statusDot.classList.add('connected');
        statusText.textContent = '已连接';
    } else {
        statusDot.classList.remove('connected');
        statusText.textContent = '未连接';
    }
}

function handleWebSocketMessage(message) {
    switch (message.type) {
        case 'plan_created':
            plans.push(message.plan);
            refreshCurrentView();
            break;
        case 'plan_updated':
            const index = plans.findIndex(p => p.id === message.plan.id);
            if (index !== -1) {
                plans[index] = message.plan;
                refreshCurrentView();
            }
            break;
        case 'plan_deleted':
            plans = plans.filter(p => p.id !== message.id);
            refreshCurrentView();
            break;
    }
}

// 加载计划数据
async function loadPlans() {
    try {
        const response = await fetch('/api/plans');
        plans = await response.json();

        // 如果是第一次加载，默认选中所有计划
        if (selectedPlanIds.size === 0) {
            plans.forEach(plan => selectedPlanIds.add(plan.id));
        }

        applyFilters();
    } catch (error) {
        console.error('加载计划失败:', error);
    }
}

// 视图切换（保留函数以防调用）
function switchView(view) {
    currentView = view;
    applyFilters();
}

function refreshCurrentView() {
    applyFilters();
}

// 过滤器
function applyFilters() {
    const searchText = document.getElementById('searchBox').value.toLowerCase();

    filteredPlans = plans.filter(plan => {
        // 先检查是否在选中列表中
        const isSelected = selectedPlanIds.has(plan.id);

        const matchesSearch = plan.name.toLowerCase().includes(searchText) ||
            (plan.description && plan.description.toLowerCase().includes(searchText)) ||
            (plan.owner && plan.owner.toLowerCase().includes(searchText));

        return isSelected && matchesSearch;
    });

    renderGanttChart();
}

// 移除表格渲染函数
function renderTable() {
    // 已移除表格视图
}

// 模态框
function showNewPlanModal() {
    document.getElementById('modalTitle').textContent = '新建计划';
    document.getElementById('planForm').reset();
    document.getElementById('planId').value = '';
    document.getElementById('milestones').innerHTML = '';

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('startDate').value = today;

    document.getElementById('planModal').classList.add('active');
}

function closePlanModal() {
    document.getElementById('planModal').classList.remove('active');
}

async function editPlan(id) {
    const plan = plans.find(p => p.id === id);
    if (!plan) return;

    document.getElementById('modalTitle').textContent = '编辑计划';
    document.getElementById('planId').value = plan.id;
    document.getElementById('planName').value = plan.name;
    document.getElementById('startDate').value = plan.startDate;
    document.getElementById('endDate').value = plan.endDate;
    document.getElementById('owner').value = plan.owner || '';
    document.getElementById('progress').value = plan.progress || 0;
    document.getElementById('status').value = plan.status || 'planned';
    document.getElementById('description').value = plan.description || '';
    document.getElementById('dependencies').value = plan.dependencies ? plan.dependencies.join(', ') : '';

    const milestonesDiv = document.getElementById('milestones');
    milestonesDiv.innerHTML = '';
    if (plan.milestones && plan.milestones.length > 0) {
        plan.milestones.forEach(milestone => {
            // 兼容旧格式（字符串）和新格式（对象）
            if (typeof milestone === 'string') {
                addMilestone(milestone, '');
            } else {
                addMilestone(milestone.name, milestone.date);
            }
        });
    }

    document.getElementById('planModal').classList.add('active');
}

async function savePlan(event) {
    event.preventDefault();

    const id = document.getElementById('planId').value;

    // 收集里程碑（带日期）
    const milestoneItems = document.querySelectorAll('#milestones .milestone-item');
    const milestones = Array.from(milestoneItems).map(item => {
        const inputs = item.querySelectorAll('input');
        return {
            name: inputs[0].value.trim(),
            date: inputs[1].value
        };
    }).filter(m => m.name && m.date);

    const dependencies = document.getElementById('dependencies').value
        .split(',')
        .map(d => d.trim())
        .filter(d => d);

    const planData = {
        name: document.getElementById('planName').value,
        type: 'project', // 默认使用project类型以保持兼容性
        startDate: document.getElementById('startDate').value,
        endDate: document.getElementById('endDate').value,
        owner: document.getElementById('owner').value,
        progress: parseInt(document.getElementById('progress').value) || 0,
        status: document.getElementById('status').value,
        description: document.getElementById('description').value,
        milestones,
        dependencies
    };

    try {
        const url = id ? `/api/plans/${id}` : '/api/plans';
        const method = id ? 'PUT' : 'POST';

        const response = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(planData)
        });

        if (response.ok) {
            closePlanModal();
            await loadPlans();
        }
    } catch (error) {
        console.error('保存计划失败:', error);
        alert('保存失败，请重试');
    }
}

async function deletePlan(id) {
    if (!confirm('确定要删除这个计划吗？')) return;

    try {
        const response = await fetch(`/api/plans/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            await loadPlans();
        }
    } catch (error) {
        console.error('删除计划失败:', error);
        alert('删除失败，请重试');
    }
}

function addMilestone(name = '', date = '') {
    const milestonesDiv = document.getElementById('milestones');
    const item = document.createElement('div');
    item.className = 'milestone-item';
    item.innerHTML = `
        <input type="text" placeholder="里程碑名称" value="${name}" style="flex: 2;">
        <input type="date" placeholder="日期" value="${date}" style="flex: 1;">
        <button type="button" class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">删除</button>
    `;
    milestonesDiv.appendChild(item);
}

// 数据导入导出
function exportData() {
    const dataStr = JSON.stringify({ plans, exportDate: new Date().toISOString() }, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nvh-plans-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

async function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data.plans || !Array.isArray(data.plans)) {
            alert('导入文件格式错误');
            return;
        }

        if (confirm(`确定要导入 ${data.plans.length} 个计划吗？这将覆盖现有数据。`)) {
            for (const plan of data.plans) {
                delete plan.id;
                await fetch('/api/plans', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(plan)
                });
            }

            await loadPlans();
            alert('导入成功！');
        }
    } catch (error) {
        console.error('导入失败:', error);
        alert('导入失败，请检查文件格式');
    }

    event.target.value = '';
}

// 打印功能
function printCurrentView() {
    window.print();
}

// 分享功能
function shareCurrentView() {
    const shareData = {
        title: 'NVH计划管理',
        text: `查看我的NVH计划 - ${filteredPlans.length}个计划`,
        url: window.location.href
    };

    if (navigator.share) {
        navigator.share(shareData)
            .catch(err => console.log('分享取消', err));
    } else {
        // 复制链接到剪贴板
        navigator.clipboard.writeText(window.location.href)
            .then(() => alert('链接已复制到剪贴板'))
            .catch(err => console.error('复制失败', err));
    }
}

// 导出为图片
async function exportAsImage() {
    const element = document.querySelector('.view-content.active');

    try {
        // 需要引入html2canvas库才能使用此功能
        if (typeof html2canvas === 'undefined') {
            alert('图片导出功能需要html2canvas库支持\n请在HTML中添加: <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>');
            return;
        }

        const canvas = await html2canvas(element);
        const link = document.createElement('a');
        link.download = `nvh-plan-${currentView}-${new Date().toISOString().split('T')[0]}.png`;
        link.href = canvas.toDataURL();
        link.click();
    } catch (error) {
        console.error('导出图片失败:', error);
        alert('导出图片失败，请重试');
    }
}

// 工具函数
function getTypeLabel(type) {
    const labels = {
        'project': '项目计划',
        'nvh-development': 'NVH开发',
        'problem-solving': '问题解决',
        'testing': '测试计划',
        'research': '研究计划'
    };
    return labels[type] || type;
}

function getStatusLabel(status) {
    const labels = {
        'planned': '计划中',
        'in-progress': '进行中',
        'completed': '已完成',
        'delayed': '延期',
        'on-hold': '暂停'
    };
    return labels[status] || status;
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    loadPlans();
    connectWebSocket();

    document.getElementById('planModal').addEventListener('click', (e) => {
        if (e.target.id === 'planModal') {
            closePlanModal();
        }
    });
});

// 计划选择器功能
function showPlanSelector() {
    const modal = document.getElementById('planSelectorModal');
    const listContainer = document.getElementById('planSelectorList');

    // 生成计划列表
    if (plans.length === 0) {
        listContainer.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">暂无计划</p>';
    } else {
        listContainer.innerHTML = plans.map(plan => `
            <div style="padding: 10px; border-bottom: 1px solid #eee; display: flex; align-items: center; gap: 10px;">
                <input type="checkbox"
                       id="plan-checkbox-${plan.id}"
                       value="${plan.id}"
                       ${selectedPlanIds.has(plan.id) ? 'checked' : ''}
                       style="width: 18px; height: 18px; cursor: pointer;">
                <label for="plan-checkbox-${plan.id}" style="cursor: pointer; flex: 1; display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-weight: 500;">${plan.name}</span>
                    <span style="font-size: 12px; color: #666;">${plan.startDate} ~ ${plan.endDate}</span>
                </label>
            </div>
        `).join('');
    }

    modal.classList.add('active');
}

function closePlanSelector() {
    document.getElementById('planSelectorModal').classList.remove('active');
}

function selectAllPlans() {
    plans.forEach(plan => {
        selectedPlanIds.add(plan.id);
        const checkbox = document.getElementById(`plan-checkbox-${plan.id}`);
        if (checkbox) checkbox.checked = true;
    });
}

function deselectAllPlans() {
    selectedPlanIds.clear();
    plans.forEach(plan => {
        const checkbox = document.getElementById(`plan-checkbox-${plan.id}`);
        if (checkbox) checkbox.checked = false;
    });
}

function applyPlanSelection() {
    // 更新选中状态
    selectedPlanIds.clear();
    plans.forEach(plan => {
        const checkbox = document.getElementById(`plan-checkbox-${plan.id}`);
        if (checkbox && checkbox.checked) {
            selectedPlanIds.add(plan.id);
        }
    });

    closePlanSelector();
    applyFilters();
}
