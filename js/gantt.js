// 甘特图渲染
function renderGanttChart() {
    const container = document.getElementById('ganttChart');

    if (filteredPlans.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>暂无计划</h3>
                <p>点击"新建计划"开始创建</p>
            </div>
        `;
        return;
    }

    // 按开始日期排序
    const sortedPlans = [...filteredPlans].sort((a, b) =>
        new Date(a.startDate) - new Date(b.startDate)
    );

    // 计算日期范围（包含所有子计划）
    const { minDate, maxDate, months } = calculateDateRange(sortedPlans);

    // 计算时间轴总宽度（使用百分比而非固定像素）
    const timelineWidthPercent = 100;

    // 渲染甘特图
    let html = `
        <div class="gantt-header">
            <div class="gantt-left">计划名称</div>
            <div class="gantt-right" style="width: ${timelineWidthPercent}%;">
                ${months.map(month => `
                    <div class="gantt-month" style="flex: 1; min-width: 0;">${month.label}</div>
                `).join('')}
            </div>
        </div>
    `;

    // 渲染主计划和子计划
    sortedPlans.forEach(plan => {
        html += renderGanttRow(plan, minDate, maxDate, months, false);

        // 渲染子计划
        if (plan.subPlans && plan.subPlans.length > 0) {
            plan.subPlans.forEach(subPlan => {
                html += renderGanttRow(subPlan, minDate, maxDate, months, true, plan);
            });
        }
    });

    container.innerHTML = html;
}

function calculateDateRange(plans) {
    // 收集所有日期（包括子计划）
    const dates = [];
    plans.forEach(p => {
        dates.push(new Date(p.startDate), new Date(p.endDate));
        if (p.subPlans && p.subPlans.length > 0) {
            p.subPlans.forEach(sub => {
                dates.push(new Date(sub.startDate), new Date(sub.endDate));
            });
        }
    });

    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));

    // 扩展范围到月初和月末
    minDate.setDate(1);
    maxDate.setMonth(maxDate.getMonth() + 1);
    maxDate.setDate(0);

    // 生成月份列表
    const months = [];
    const current = new Date(minDate);

    while (current <= maxDate) {
        const year = current.getFullYear();
        const month = current.getMonth() + 1;
        const daysInMonth = new Date(year, month, 0).getDate();

        months.push({
            year,
            month,
            label: `${year}-${String(month).padStart(2, '0')}`,
            daysInMonth,
            date: new Date(current)
        });

        current.setMonth(current.getMonth() + 1);
    }

    return { minDate, maxDate, months };
}

function renderGanttRow(plan, minDate, maxDate, months, isSubPlan = false, parentPlan = null) {
    const startDate = new Date(plan.startDate);
    const endDate = new Date(plan.endDate);

    // 计算条形图位置和宽度（使用百分比）
    const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
    const startOffset = Math.ceil((startDate - minDate) / (1000 * 60 * 60 * 24));
    const duration = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

    const leftPercent = (startOffset / totalDays) * 100;
    const widthPercent = (duration / totalDays) * 100;

    // 计算里程碑位置（按实际日期）
    let milestonesHtml = '';
    if (plan.milestones && plan.milestones.length > 0) {
        plan.milestones.forEach((milestone, index) => {
            // 兼容旧格式（字符串）和新格式（对象）
            let milestoneName, milestoneDate;

            if (typeof milestone === 'string') {
                milestoneName = milestone;
                // 旧格式：均匀分布（跳过）
                return;
            } else {
                milestoneName = milestone.name;
                milestoneDate = milestone.date;
            }

            if (!milestoneDate) return;

            // 计算里程碑在计划时间轴上的位置
            const mDate = new Date(milestoneDate);
            const milestoneOffset = Math.ceil((mDate - startDate) / (1000 * 60 * 60 * 24));
            const milestonePos = (milestoneOffset / duration) * 100;

            // 格式化日期为 MM-DD 格式
            const dateObj = new Date(milestoneDate);
            const month = String(dateObj.getMonth() + 1).padStart(2, '0');
            const day = String(dateObj.getDate()).padStart(2, '0');
            const shortDate = `${month}-${day}`;

            // 只显示在计划时间范围内的里程碑
            if (mDate >= startDate && mDate <= endDate) {
                milestonesHtml += `
                    <div class="gantt-milestone"
                         style="left: ${milestonePos}%"
                         title="${milestoneName} - ${milestoneDate}">
                        <span class="milestone-marker">◆</span>
                        <span class="milestone-name">${milestoneName}</span>
                        <span class="milestone-date">${shortDate}</span>
                        <span class="milestone-label">${milestoneName}<br/>${milestoneDate}</span>
                    </div>
                `;
            }
        });
    }

    const indent = isSubPlan ? 'style="padding-left: 30px;"' : '';
    const barClass = isSubPlan ? 'gantt-bar-sub' : 'gantt-bar';
    const typeClass = isSubPlan ? `type-${parentPlan.type}` : `type-${plan.type}`;
    const planName = isSubPlan ? `└─ ${plan.name}` : plan.name;

    return `
        <div class="gantt-row ${isSubPlan ? 'gantt-row-sub' : ''}">
            <div class="gantt-task-name" ${indent}>
                <div style="display: flex; justify-content: space-between; align-items: start;">
                    <div style="flex: 1;">
                        <h3>${planName}</h3>
                        <div class="task-meta">
                            ${isSubPlan ? '专业计划' : '主计划'}${plan.owner ? ' · ' + plan.owner : ''}
                        </div>
                    </div>
                    ${!isSubPlan ? `
                        <div style="display: flex; gap: 4px; margin-left: 10px; flex-shrink: 0;">
                            <button class="btn btn-secondary btn-xs" onclick="editPlan('${plan.id}')" title="编辑">✏️</button>
                            <button class="btn btn-danger btn-xs" onclick="deletePlan('${plan.id}')" title="删除">🗑️</button>
                        </div>
                    ` : ''}
                </div>
            </div>
            <div class="gantt-timeline">
                <div class="${barClass} ${typeClass}"
                     style="left: ${leftPercent}%; width: ${Math.max(widthPercent, 2)}%"
                     title="${plan.name}\n${plan.startDate} ~ ${plan.endDate}${plan.description ? '\n' + plan.description : ''}">
                    <div class="gantt-bar-content">
                        <span>${plan.name}</span>
                        <span>${plan.progress || 0}%</span>
                    </div>
                    <div class="gantt-progress" style="width: ${plan.progress || 0}%"></div>
                    ${milestonesHtml}
                </div>
            </div>
        </div>
    `;
}

// 添加拖拽功能（高级功能）
function enableGanttDrag() {
    let isDragging = false;
    let currentBar = null;
    let startX = 0;

    document.addEventListener('mousedown', (e) => {
        if (e.target.closest('.gantt-bar')) {
            isDragging = true;
            currentBar = e.target.closest('.gantt-bar');
            startX = e.clientX;
            currentBar.style.cursor = 'grabbing';
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (isDragging && currentBar) {
            const deltaX = e.clientX - startX;
            const currentLeft = parseInt(currentBar.style.left) || 0;
            currentBar.style.left = (currentLeft + deltaX) + 'px';
            startX = e.clientX;
        }
    });

    document.addEventListener('mouseup', () => {
        if (isDragging && currentBar) {
            currentBar.style.cursor = 'pointer';
            isDragging = false;
            currentBar = null;
        }
    });
}

// 启用拖拽（可选功能）
// enableGanttDrag();
