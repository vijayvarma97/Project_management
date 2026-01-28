namespace sap.hc.project;

using {
    managed,
    cuid,
    sap.common.CodeList
} from '@sap/cds/common';

/**
 * Hierarchical WBS: Phases, Sub-Phases, and Tasks
 */
entity Tasks : cuid, managed {
    title          : String(255) @assert.unique;
    descr          : String(1000);
    type           : Association to TaskTypes; // Phase, Milestone, or Task
    status         : Association to TaskStatuses;
    priority       : Association to Priorities;
    
    // Scheduling Fields
    startDate      : DateTime;
    endDate        : DateTime;
    plannedDuration: Integer; // in hours
    actualDuration : Integer; // in hours
    percentComplete: Decimal(5, 2) default 0.00;
    constraintType : String(20); // e.g., "Must Start On"
    
    // WBS Recursive Association
    parent         : Association to Tasks;
    children       : Composition of many Tasks on children.parent = $self;
    
    // Resource & Skills
    assignments    : Composition of many TaskAssignments on assignments.task = $self;
    skillRequired  : Association to Skills;
}

/**
 * Linking Projects/Tasks to Employees (Resource Allocation)
 */
entity TaskAssignments : cuid, managed {
    task     : Association to Tasks;
    employee : Association to Employees;
    effort   : Integer; // Hours assigned
}

// --- Master Data & Lookups ---

entity TaskTypes : CodeList {
    key code : String(20); // PHASE, MILESTONE, TASK
}

entity TaskStatuses : CodeList {
    key code : String(20); // OPEN, IN_PROGRESS, COMPLETED, BLOCKED
}

entity Priorities : CodeList {
    key code : String(20); // LOW, MEDIUM, HIGH, CRITICAL
}

// Mocking external references to Employees and Skills for schema integrity
entity Employees : cuid, managed {
    name          : String(100);
    email         : String(255);
    currentProject: Association to Projects;
}

entity Projects : cuid, managed {
    name        : String(100);
    description : String(500);
    tasks       : Composition of many Tasks on tasks.parent is null; // Root tasks
}

entity Skills : CodeList {
    key code : String(20);
}