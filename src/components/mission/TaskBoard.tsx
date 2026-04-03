import React, { useState, useMemo } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import {
  GripVertical,
  Plus,
  X,
  Crown,
  Zap,
  Palette,
  ClipboardList,
  Handshake,
  AlertCircle,
  User as UserIcon,
} from 'lucide-react';
import type {
  MissionTask,
  TaskStatus,
  DNAType,
  MissionVolunteer,
} from '../../hooks/useMissionSocket';

const COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'PENDING', label: 'Ожидание', color: 'bg-slate-500' },
  { id: 'ASSIGNED', label: 'Назначено', color: 'bg-amber-500' },
  { id: 'IN_PROGRESS', label: 'В работе', color: 'bg-blue-500' },
  { id: 'COMPLETED', label: 'Завершено', color: 'bg-emerald-500' },
];

const DNA_CONFIG: Record<DNAType, { icon: React.ReactNode; label: string; color: string }> = {
  LEADER: { icon: <Crown className="w-3 h-3" />, label: 'Лидер', color: 'text-amber-400 bg-amber-400/15' },
  EXECUTOR: { icon: <Zap className="w-3 h-3" />, label: 'Исполнитель', color: 'text-blue-400 bg-blue-400/15' },
  CREATOR: { icon: <Palette className="w-3 h-3" />, label: 'Креатор', color: 'text-purple-400 bg-purple-400/15' },
  ORGANIZER: { icon: <ClipboardList className="w-3 h-3" />, label: 'Организатор', color: 'text-slate-400 bg-slate-400/15' },
  MEDIATOR: { icon: <Handshake className="w-3 h-3" />, label: 'Медиатор', color: 'text-emerald-400 bg-emerald-400/15' },
};

const PRIORITY_COLORS: Record<number, string> = {
  0: 'border-l-slate-600',
  1: 'border-l-blue-500',
  2: 'border-l-amber-500',
  3: 'border-l-red-500',
};

interface TaskBoardProps {
  tasks: MissionTask[];
  volunteers: MissionVolunteer[];
  missionId: string;
  onTaskStatusChange: (taskId: string, newStatus: TaskStatus) => void;
  onAddTask: (title: string, priority: number, requiredDNA: DNAType | null) => void;
  isOrganizer: boolean;
}

function TaskCard({
  task,
  volunteers,
  isDragging,
}: {
  task: MissionTask;
  volunteers: MissionVolunteer[];
  isDragging?: boolean;
}) {
  const assignedVol = task.assignedTo
    ? volunteers.find((v) => v.userId === task.assignedTo)
    : null;

  const dnaConf = task.requiredDNA ? DNA_CONFIG[task.requiredDNA] : null;
  const priorityBorder = PRIORITY_COLORS[Math.min(task.priority, 3)] ?? PRIORITY_COLORS[0];

  return (
    <div
      className={`
        bg-slate-800/80 rounded-lg border-l-4 ${priorityBorder} p-3 
        backdrop-blur-sm transition-shadow
        ${isDragging ? 'shadow-2xl shadow-cyan-500/20 ring-1 ring-cyan-500/30' : 'shadow-md'}
      `}
    >
      <div className="flex items-start gap-2">
        <GripVertical className="w-4 h-4 text-slate-600 mt-0.5 shrink-0 cursor-grab" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-100 leading-tight">{task.title}</p>
          {task.description && (
            <p className="text-xs text-slate-400 mt-1 line-clamp-2">{task.description}</p>
          )}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {dnaConf && (
              <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${dnaConf.color}`}>
                {dnaConf.icon}
                {dnaConf.label}
              </span>
            )}
            {assignedVol && (
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-300 bg-slate-700/50 px-1.5 py-0.5 rounded-full">
                {assignedVol.user.avatar ? (
                  <img
                    src={assignedVol.user.avatar}
                    alt=""
                    className="w-3.5 h-3.5 rounded-full"
                  />
                ) : (
                  <UserIcon className="w-3 h-3" />
                )}
                {assignedVol.user.name.split(' ')[0]}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SortableTaskCard({
  task,
  volunteers,
}: {
  task: MissionTask;
  volunteers: MissionVolunteer[];
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
    >
      <TaskCard task={task} volunteers={volunteers} isDragging={isDragging} />
    </motion.div>
  );
}

function AddTaskForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (title: string, priority: number, dna: DNAType | null) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(1);
  const [dna, setDna] = useState<DNAType | ''>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit(title.trim(), priority, dna || null);
    setTitle('');
    setPriority(1);
    setDna('');
  };

  return (
    <motion.form
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      onSubmit={handleSubmit}
      className="bg-slate-800/60 rounded-lg p-3 space-y-2 border border-slate-700/50"
    >
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Название задачи..."
        className="w-full bg-slate-900/50 text-sm text-slate-100 rounded px-2.5 py-1.5 border border-slate-700 focus:border-cyan-500 focus:outline-none placeholder:text-slate-500"
      />
      <div className="flex items-center gap-2">
        <select
          value={priority}
          onChange={(e) => setPriority(Number(e.target.value))}
          className="bg-slate-900/50 text-xs text-slate-300 rounded px-2 py-1 border border-slate-700 focus:border-cyan-500 focus:outline-none"
        >
          <option value={0}>Низкий</option>
          <option value={1}>Средний</option>
          <option value={2}>Высокий</option>
          <option value={3}>Критический</option>
        </select>
        <select
          value={dna}
          onChange={(e) => setDna(e.target.value as DNAType | '')}
          className="bg-slate-900/50 text-xs text-slate-300 rounded px-2 py-1 border border-slate-700 focus:border-cyan-500 focus:outline-none"
        >
          <option value="">Любой DNA</option>
          {Object.entries(DNA_CONFIG).map(([key, conf]) => (
            <option key={key} value={key}>{conf.label}</option>
          ))}
        </select>
      </div>
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
        <button
          type="submit"
          disabled={!title.trim()}
          className="text-xs bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white px-3 py-1 rounded font-medium transition-colors"
        >
          Добавить
        </button>
      </div>
    </motion.form>
  );
}

export default function TaskBoard({
  tasks,
  volunteers,
  missionId: _missionId,
  onTaskStatusChange,
  onAddTask,
  isOrganizer,
}: TaskBoardProps) {
  const [activeTask, setActiveTask] = useState<MissionTask | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const tasksByColumn = useMemo(() => {
    const grouped: Record<TaskStatus, MissionTask[]> = {
      PENDING: [],
      ASSIGNED: [],
      IN_PROGRESS: [],
      COMPLETED: [],
      BLOCKED: [],
    };
    for (const task of tasks) {
      (grouped[task.status] ?? grouped.PENDING).push(task);
    }
    return grouped;
  }, [tasks]);

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const taskId = active.id as string;
    const overId = over.id as string;

    const targetColumn = COLUMNS.find((c) => c.id === overId);
    if (targetColumn) {
      const task = tasks.find((t) => t.id === taskId);
      if (task && task.status !== targetColumn.id) {
        onTaskStatusChange(taskId, targetColumn.id);
      }
      return;
    }

    const overTask = tasks.find((t) => t.id === overId);
    if (overTask) {
      const task = tasks.find((t) => t.id === taskId);
      if (task && task.status !== overTask.status) {
        onTaskStatusChange(taskId, overTask.status);
      }
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <LayoutGroup>
        <div className="grid grid-cols-4 gap-3 h-full">
          {COLUMNS.map((col) => {
            const columnTasks = tasksByColumn[col.id] ?? [];
            return (
              <React.Fragment key={col.id}>
                <SortableContext
                  items={columnTasks.map((t) => t.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <DroppableColumn
                    column={col}
                    tasks={columnTasks}
                    volunteers={volunteers}
                    isOrganizer={isOrganizer}
                    showAddForm={showAddForm && col.id === 'PENDING'}
                    onToggleAddForm={() => setShowAddForm((v) => !v)}
                    onAddTask={(title, priority, dna) => {
                      onAddTask(title, priority, dna);
                      setShowAddForm(false);
                    }}
                    onCancelAdd={() => setShowAddForm(false)}
                  />
                </SortableContext>
              </React.Fragment>
            );
          })}
        </div>
      </LayoutGroup>

      <DragOverlay>
        {activeTask ? (
          <div className="rotate-2 scale-105">
            <TaskCard task={activeTask} volunteers={volunteers} isDragging />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function DroppableColumn({
  column,
  tasks,
  volunteers,
  isOrganizer,
  showAddForm,
  onToggleAddForm,
  onAddTask,
  onCancelAdd,
}: {
  column: (typeof COLUMNS)[number];
  tasks: MissionTask[];
  volunteers: MissionVolunteer[];
  isOrganizer: boolean;
  showAddForm: boolean;
  onToggleAddForm: () => void;
  onAddTask: (title: string, priority: number, dna: DNAType | null) => void;
  onCancelAdd: () => void;
}) {
  const { setNodeRef } = useSortable({ id: column.id, data: { type: 'column' } });

  return (
    <div
      ref={setNodeRef}
      className="bg-slate-900/40 rounded-xl border border-slate-700/40 flex flex-col min-h-0"
    >
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-700/30">
        <div className={`w-2 h-2 rounded-full ${column.color}`} />
        <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
          {column.label}
        </span>
        <span className="ml-auto text-[10px] bg-slate-800 text-slate-400 rounded-full px-1.5 py-0.5 font-mono">
          {tasks.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2 scrollbar-thin">
        <AnimatePresence mode="popLayout">
          {tasks.length === 0 && !showAddForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-8 text-slate-600"
            >
              <AlertCircle className="w-5 h-5 mb-1" />
              <span className="text-xs">Пусто</span>
            </motion.div>
          )}

          {tasks.map((task) => (
            <React.Fragment key={task.id}>
              <SortableTaskCard task={task} volunteers={volunteers} />
            </React.Fragment>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {showAddForm && (
            <AddTaskForm onSubmit={onAddTask} onCancel={onCancelAdd} />
          )}
        </AnimatePresence>
      </div>

      {column.id === 'PENDING' && isOrganizer && !showAddForm && (
        <button
          onClick={onToggleAddForm}
          className="flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-cyan-400 py-2 border-t border-slate-700/30 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Добавить задачу
        </button>
      )}
    </div>
  );
}
