// 子计划管理
let currentPlanForSubPlans = null;
let currentEditingSubPlan = null;

function manageSubPlans() {
    const planId = document.getElementById('planId').value;

    if (!planId) {
        alert('请先保存主计划，再添加子计划');
        return;
    }

    const plan = plans.find(p => p.id === planId);
    if (!plan) {
        alert('找不到计划');
        return;
    }

    currentPlanForSubPlans = plan;
    renderSubPlansList();
    updateSubPlansPreview();

    document.getElementById('subPlanModal').classList.add('active');
}

function closeSubPlanModal() {
    document.getElementById('subPlanModal').classList.remove('active');
    document.getElementById('newSubPlanForm').style.display = 'none';
    currentPlanForSubPlans = null;
    currentEditingSubPlan = null;
}

function showNewSubPlanForm() {
    document.getElementById('newSubPlanForm').style.display = 'block';
    document.getElementById('subPlanName').value = '';
    document.getElementById('subStartDate').value = '';
    document.getElementById('subEndDate').value = '';
    document.getElementById('subOwner').value = '';
    document.getElementById('subProgress').value = 0;
    document.getElementById('subStatus').value = 'planned';
    document.getElementById('subMilestones').innerHTML = '';
    currentEditingSubPlan = null;

    // 设置默认日期为主计划的日期范围
    if (currentPlanForSubPlans) {
        document.getElementById('subStartDate').value = currentPlanForSubPlans.startDate;
        document.getElementById('subEndDate').value = currentPlanForSubPlans.endDate;
    }
}

function cancelSubPlanForm() {
    document.getElementById('newSubPlanForm').style.display = 'none';
    currentEditingSubPlan = null;
}

function addSubMilestone(name = '', date = '') {
    const container = document.getElementById('subMilestones');
    const item = document.createElement('div');
    item.className = 'milestone-item';
    item.innerHTML = `
        <input type="text" placeholder="里程碑名称" value="${name}" style="flex: 2;">
        <input type="date" placeholder="日期" value="${date}" style="flex: 1;">
        <button type="button" class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">删除</button>
    `;
    container.appendChild(item);
}

async function saveSubPlan() {
    if (!currentPlanForSubPlans) return;

    const name = document.getElementById('subPlanName').value.trim();
    const startDate = document.getElementById('subStartDate').value;
    const endDate = document.getElementById('subEndDate').value;

    if (!name || !startDate || !endDate) {
        alert('请填写必填项');
        return;
    }

    // 收集里程碑（带日期）
    const milestoneItems = document.querySelectorAll('#subMilestones .milestone-item');
    const milestones = Array.from(milestoneItems).map(item => {
        const inputs = item.querySelectorAll('input');
        return {
            name: inputs[0].value.trim(),
            date: inputs[1].value
        };
    }).filter(m => m.name && m.date);

    const subPlanData = {
        name,
        startDate,
        endDate,
        owner: document.getElementById('subOwner').value,
        progress: parseInt(document.getElementById('subProgress').value) || 0,
        status: document.getElementById('subStatus').value,
        milestones
    };

    try {
        let response;
        if (currentEditingSubPlan) {
            // 更新子计划
            response = await fetch(`/api/plans/${currentPlanForSubPlans.id}/subplans/${currentEditingSubPlan.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(subPlanData)
            });
        } else {
            // 创建新子计划
            response = await fetch(`/api/plans/${currentPlanForSubPlans.id}/subplans`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(subPlanData)
            });
        }

        if (response.ok) {
            await loadPlans();
            currentPlanForSubPlans = plans.find(p => p.id === currentPlanForSubPlans.id);
            renderSubPlansList();
            updateSubPlansPreview();
            cancelSubPlanForm();
        }
    } catch (error) {
        console.error('保存子计划失败:', error);
        alert('保存失败，请重试');
    }
}

function renderSubPlansList() {
    const container = document.getElementById('subPlansList');

    if (!currentPlanForSubPlans || !currentPlanForSubPlans.subPlans || currentPlanForSubPlans.subPlans.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #999;">
                <p>暂无子计划</p>
                <p style="font-size: 13px;">点击"添加子计划"开始创建</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div style="display: grid; gap: 15px;">
            ${currentPlanForSubPlans.subPlans.map(subPlan => `
                <div style="border: 1px solid #ddd; border-radius: 8px; padding: 15px; background: white;">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 10px;">
                        <div>
                            <h4 style="margin-bottom: 5px;">${subPlan.name}</h4>
                            <div style="font-size: 13px; color: #666;">
                                📅 ${subPlan.startDate} ~ ${subPlan.endDate}
                                ${subPlan.owner ? `<br>👤 ${subPlan.owner}` : ''}
                            </div>
                        </div>
                        <div style="display: flex; gap: 5px;">
                            <button class="btn btn-secondary btn-sm" onclick='editSubPlan(${JSON.stringify(subPlan).replace(/'/g, "&apos;")})'>编辑</button>
                            <button class="btn btn-danger btn-sm" onclick="deleteSubPlan('${subPlan.id}')">删除</button>
                        </div>
                    </div>

                    <div style="margin-bottom: 10px;">
                        <span class="status-badge status-${subPlan.status}">${getStatusLabel(subPlan.status)}</span>
                        <span style="margin-left: 10px; font-size: 13px; color: #666;">进度: ${subPlan.progress || 0}%</span>
                    </div>

                    <div style="background: #f8f9fa; padding: 8px; border-radius: 4px; margin-bottom: 8px;">
                        <div class="progress-bar" style="width: 100%;">
                            <div class="progress-fill" style="width: ${subPlan.progress || 0}%"></div>
                        </div>
                    </div>

                    ${subPlan.milestones && subPlan.milestones.length > 0 ? `
                        <div style="margin-top: 10px;">
                            <strong style="font-size: 13px; color: #555;">专业里程碑:</strong>
                            <ul style="margin: 5px 0 0 20px; font-size: 13px; color: #666;">
                                ${subPlan.milestones.map(m => {
                                    if (typeof m === 'string') {
                                        return `<li>${m}</li>`;
                                    } else {
                                        return `<li>${m.name} - ${m.date}</li>`;
                                    }
                                }).join('')}
                            </ul>
                        </div>
                    ` : ''}
                </div>
            `).join('')}
        </div>
    `;
}

function editSubPlan(subPlan) {
    currentEditingSubPlan = subPlan;

    document.getElementById('newSubPlanForm').style.display = 'block';
    document.getElementById('subPlanName').value = subPlan.name;
    document.getElementById('subStartDate').value = subPlan.startDate;
    document.getElementById('subEndDate').value = subPlan.endDate;
    document.getElementById('subOwner').value = subPlan.owner || '';
    document.getElementById('subProgress').value = subPlan.progress || 0;
    document.getElementById('subStatus').value = subPlan.status || 'planned';

    const milestonesDiv = document.getElementById('subMilestones');
    milestonesDiv.innerHTML = '';
    if (subPlan.milestones && subPlan.milestones.length > 0) {
        subPlan.milestones.forEach(milestone => {
            // 兼容旧格式（字符串）和新格式（对象）
            if (typeof milestone === 'string') {
                addSubMilestone(milestone, '');
            } else {
                addSubMilestone(milestone.name, milestone.date);
            }
        });
    }

    // 滚动到表单
    document.getElementById('newSubPlanForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function deleteSubPlan(subId) {
    if (!confirm('确定要删除这个子计划吗？')) return;

    if (!currentPlanForSubPlans) return;

    try {
        const response = await fetch(`/api/plans/${currentPlanForSubPlans.id}/subplans/${subId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            await loadPlans();
            currentPlanForSubPlans = plans.find(p => p.id === currentPlanForSubPlans.id);
            renderSubPlansList();
            updateSubPlansPreview();
        }
    } catch (error) {
        console.error('删除子计划失败:', error);
        alert('删除失败，请重试');
    }
}

function updateSubPlansPreview() {
    const preview = document.getElementById('subPlansPreview');

    if (!currentPlanForSubPlans || !currentPlanForSubPlans.subPlans || currentPlanForSubPlans.subPlans.length === 0) {
        preview.innerHTML = '<p style="color: #999; font-size: 13px; margin: 10px 0;">暂无子计划</p>';
        return;
    }

    preview.innerHTML = `
        <div style="margin-top: 10px; padding: 10px; background: #f8f9fa; border-radius: 6px;">
            <div style="font-size: 13px; color: #666;">
                已添加 ${currentPlanForSubPlans.subPlans.length} 个子计划:
                ${currentPlanForSubPlans.subPlans.map(s => s.name).join('、')}
            </div>
        </div>
    `;
}
