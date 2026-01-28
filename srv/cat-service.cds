using { sap.hc.project as my } from '../db/schema';

service ProjectService {

    entity Projects as projection on my.Projects;

    // --- FIX START: This annotation is REQUIRED ---
    @cds.redirection.target 
    entity Tasks as projection on my.Tasks {
        *,
        case 
            when percentComplete < 30 then 'Error'
            when percentComplete < 70 then 'Critical'
            else 'Success' 
        end as statusCriticality : String
    };
    // --- FIX END ---

    
    entity EmployeeLookup as projection on my.Employees;

    
    entity GanttChartTasks as projection on my.Tasks {
        key ID,
        title,
        startDate as start,
        endDate as end,
        percentComplete,
        type.code as type,
        parent.ID as parentID
    };

    entity TaskAssignments as projection on my.TaskAssignments;
}



