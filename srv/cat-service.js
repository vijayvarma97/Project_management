const cds = require('@sap/cds');

module.exports = cds.service.impl(async function() {
    const { Tasks, TaskAssignments, EmployeeLookup } = this.entities;

    // --- 2.1 AUTOMATED PROGRESS CALCULATION (ROLL-UP) ---
    this.after('UPDATE', 'Tasks', async (data, req) => {
        if (data.percentComplete === undefined && data.plannedDuration === undefined) return;
        
        const taskId = data.ID;
        const task = await SELECT.one.from(Tasks).where({ ID: taskId }).columns('parent_ID');
        
        if (task && task.parent_ID) {
            await calculateParentProgress(task.parent_ID, Tasks);
        }
    });

    // --- 2.2 RESOURCE AVAILABILITY VALIDATION ---
    this.before('CREATE', 'TaskAssignments', async (req) => {
        const { employee_ID, effort, task_ID } = req.data;

        // 1. Fetch the dates of the task we are assigning to
        const targetTask = await SELECT.one.from(Tasks).where({ ID: task_ID }).columns('startDate', 'endDate');
        if (!targetTask.startDate || !targetTask.endDate) {
            return req.error(400, 'Task must have start and end dates before assigning resources.');
        }

        // 2. Aggregate existing effort for this employee during the task duration
        // We join TaskAssignments with Tasks to filter by the date range
        const existingAssignments = await SELECT.from(TaskAssignments).where({
            employee_ID: employee_ID,
            task: {
                startDate: { '<=': targetTask.endDate },
                endDate: { '>=': targetTask.startDate }
            }
        });

        const totalEffort = existingAssignments.reduce((sum, assn) => sum + (assn.effort || 0), 0);
        const dailyCapacity = 8; // Assuming standard 8h workday
        
        // Simple logic: if new effort + existing effort > daily capacity (simplification for demo)
        // In a real scenario, you'd calculate this day-by-day
        if (totalEffort + effort > (dailyCapacity * 5)) { // 5-day week threshold
            return req.error(409, `Resource Overload: Employee is already booked for ${totalEffort}h in this period.`);
        }
    });

    // --- 2.3 GANTT DATA TRANSFORMATION ---
    // This allows the UI to request a flat or specifically formatted structure if needed
    this.on('READ', 'GanttChartTasks', async (req, next) => {
        const data = await next();
        if (!data) return data;

        // Ensure dates are in the format UI5 Gantt prefers (ISO String or specific Timestamp)
        const formatData = (item) => ({
            ...item,
            start: item.start ? new Date(item.start).toISOString() : null,
            end: item.end ? new Date(item.end).toISOString() : null,
            // Add a "type" property for UI5 Shape mapping (Phase vs Task)
            shapeType: item.type === 'PHASE' ? 'Summary' : (item.type === 'MILESTONE' ? 'Milestone' : 'Task')
        });

        return Array.isArray(data) ? data.map(formatData) : formatData(data);
    });
});

/**
 * Recursive function to calculate weighted average progress
 */
async function calculateParentProgress(parentId, Tasks) {
    const subTasks = await SELECT.from(Tasks).where({ parent_ID: parentId });
    if (subTasks.length === 0) return;

    let totalDuration = 0;
    let weightedProgressSum = 0;

    subTasks.forEach(sub => {
        const duration = sub.plannedDuration || 1;
        totalDuration += duration;
        weightedProgressSum += (sub.percentComplete * duration);
    });

    const newParentPercent = totalDuration > 0 ? (weightedProgressSum / totalDuration) : 0;
    await UPDATE(Tasks).set({ percentComplete: newParentPercent }).where({ ID: parentId });

    const parent = await SELECT.one.from(Tasks).where({ ID: parentId }).columns('parent_ID');
    if (parent && parent.parent_ID) {
        await calculateParentProgress(parent.parent_ID, Tasks);
    }
}