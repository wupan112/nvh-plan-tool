// 时间轴视图渲染
function renderTimeline() {
    const container = document.getElementById('timelineChart');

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

    let html = '<div class="timeline">';
    let itemIndex = 0;

    sortedPlans.forEach(plan => {
        html += renderTimelineItem(plan, itemIndex, false);
        itemIndex++;

        // 渲染子计划
        if (plan.subPlans && plan.subPlans.length > 0) {
            plan.subPlans.forEach(subPlan => {
                html += renderTimelineItem(subPlan, itemIndex, true, plan);
                itemIndex++;
            });
        }
    });

    html += '</div>';
    container.innerHTML = html;
}

function renderTimelineItem(plan, index, isSubPlan = false, parentPlan = null) {
    const statusColor = getStatusColor(plan.status);
    const typeLabel = isSubPlan ? '专业计划' : getTypeLabel(plan.type);
    const planName = isSubPlan ? `└─ ${plan.name}` : plan.name;
    const clickAction = isSubPlan ? '' : `onclick="editPlan('${plan.id}')"`;
    const cursorStyle = isSubPlan ? '' : 'cursor: pointer;';

    return `
        <div class="timeline-item ${isSubPlan ? 'timeline-item-sub' : ''}">
            <div class="timeline-dot" style="background: ${statusColor}; box-shadow: 0 0 0 4px #fff, 0 0 0 8px ${statusColor}40;"></div>
            <div class="timeline-content" ${clickAction} style="${cursorStyle}">
                <h3>${planName}</h3>
                <div class="timeline-date">
                    📅 ${plan.startDate} ~ ${plan.endDate}
                    ${plan.owner ? `<br>👤 ${plan.owner}` : ''}
                </div>
                ${plan.description ? `
                    <p style="margin: 10px 0; color: #555; font-size: 14px;">
                        ${plan.description}
                    </p>
                ` : ''}
                <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
                    <span class="timeline-badge type-badge">${typeLabel}</span>
                    <span class="timeline-badge status-badge status-${plan.status}">
                        ${getStatusLabel(plan.status)}
                    </span>
                    <div style="flex: 1; min-width: 120px;">
                        <div class="progress-bar" style="width: 100%;">
                            <div class="progress-fill" style="width: ${plan.progress || 0}%"></div>
                        </div>
                        <span style="font-size: 11px; color: #7f8c8d; margin-top: 4px; display: block;">
                            进度: ${plan.progress || 0}%
                        </span>
                    </div>
                </div>
                ${plan.milestones && plan.milestones.length > 0 ? `
                    <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #eee;">
                        <strong style="font-size: 13px; color: #555;">
                            ${isSubPlan ? '🔸 专业里程碑:' : '🔷 里程碑:'}
                        </strong>
                        <ul style="margin: 8px 0 0 20px; font-size: 13px; color: #666;">
                            ${plan.milestones.map(m => `<li><span style="color: #ffd700;">◆</span> ${m}</li>`).join('')}
                        </ul>
                    </div>
                ` : ''}
                ${isSubPlan && parentPlan ? `
                    <div style="margin-top: 10px; font-size: 12px; color: #999;">
                        所属: ${parentPlan.name}
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

function getStatusColor(status) {
    const colors = {
        'planned': '#3498db',
        'in-progress': '#f39c12',
        'completed': '#27ae60',
        'delayed': '#e74c3c',
        'on-hold': '#9b59b6'
    };
    return colors[status] || '#95a5a6';
}

// 添加时间轴动画
function animateTimeline() {
    const items = document.querySelectorAll('.timeline-item');

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '0';
                entry.target.style.transform = 'translateY(20px)';

                setTimeout(() => {
                    entry.target.style.transition = 'all 0.6s ease-out';
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }, 100);

                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1
    });

    items.forEach(item => observer.observe(item));
}

// 在渲染后调用动画
setTimeout(() => {
    if (currentView === 'timeline') {
        animateTimeline();
    }
}, 100);
