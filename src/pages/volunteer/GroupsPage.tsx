import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Plus, Link2, LogOut, Crown, Copy, Check, Loader2, UserPlus, X } from 'lucide-react';
import { PageContainer } from '../../../components/ui/Layouts';
import { Button, toast } from '../../../components/ui';
import { groupsApi, type VolunteerGroupInfo } from '../../../api/client';

// ─── Create Group Modal ──────────────────────────────────────────────────────

const CreateGroupModal: React.FC<{ onClose: () => void; onCreated: () => void }> = ({ onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      const result = await groupsApi.createGroup({ name: name.trim(), description: description.trim() || undefined, isPublic });
      setCreatedCode(result.inviteCode);
      onCreated();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  const inviteUrl = createdCode ? `${window.location.origin}/#/volunteer/groups?join=${createdCode}` : '';

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    toast.success('Ссылка скопирована!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-md bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300">
          <X size={20} />
        </button>

        {!createdCode ? (
          <>
            <h3 className="text-xl font-serif text-stone-900 dark:text-gray-100 mb-6">Создать группу</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400 mb-2">
                  Название
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Название группы"
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-gray-600 bg-stone-50 dark:bg-gray-700 text-stone-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400 mb-2">
                  Описание
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Описание (необязательно)"
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-gray-600 bg-stone-50 dark:bg-gray-700 text-stone-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-stone-400 resize-none"
                />
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 rounded border-stone-300 dark:border-gray-600"
                />
                <span className="text-sm text-stone-700 dark:text-gray-300">Публичная группа</span>
              </label>
            </div>
            <Button onClick={handleCreate} disabled={!name.trim() || loading} className="w-full mt-6 justify-center">
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
              Создать группу
            </Button>
          </>
        ) : (
          <>
            <div className="text-center space-y-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30 mx-auto">
                <Check className="text-emerald-600" size={28} />
              </div>
              <h3 className="text-xl font-serif text-stone-900 dark:text-gray-100">Группа создана!</h3>
              <p className="text-sm text-stone-600 dark:text-gray-400">Поделитесь ссылкой для приглашения:</p>
              <div className="flex items-center gap-2 bg-stone-50 dark:bg-gray-700 p-3 rounded-xl border border-stone-200 dark:border-gray-600">
                <input readOnly value={inviteUrl} className="flex-1 bg-transparent text-sm text-stone-700 dark:text-gray-300 outline-none truncate" />
                <button onClick={handleCopy} className="p-2 hover:bg-stone-200 dark:hover:bg-gray-600 rounded-lg transition-colors">
                  {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} className="text-stone-500 dark:text-gray-400" />}
                </button>
              </div>
              <Button variant="secondary" onClick={onClose} className="w-full justify-center mt-4">
                Готово
              </Button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};

// ─── Group Card ──────────────────────────────────────────────────────────────

const GroupCard: React.FC<{
  group: VolunteerGroupInfo;
  onLeave: (id: string) => void;
  onCopyInvite: (group: VolunteerGroupInfo) => void;
}> = ({ group, onLeave, onCopyInvite }) => {
  const isLeader = group.myRole === 'LEADER';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="bg-white dark:bg-gray-800 rounded-2xl border border-stone-200 dark:border-gray-700 p-6 shadow-sm"
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-serif text-stone-900 dark:text-gray-100">{group.name}</h3>
            {isLeader && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                <Crown size={10} /> Лидер
              </span>
            )}
          </div>
          {group.description && (
            <p className="mt-1 text-sm text-stone-500 dark:text-gray-400">{group.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-gray-700 px-3 py-1.5 rounded-full">
          <Users size={14} className="text-stone-500 dark:text-gray-400" />
          <span className="text-sm font-medium text-stone-700 dark:text-gray-300">{group.memberCount}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {group.members.slice(0, 6).map((m) => (
          <div
            key={m.id}
            className="flex items-center gap-1.5 bg-stone-50 dark:bg-gray-700 px-2.5 py-1 rounded-full"
            title={m.name}
          >
            {m.avatar ? (
              <img src={m.avatar} alt={m.name} className="w-5 h-5 rounded-full object-cover" />
            ) : (
              <div className="w-5 h-5 rounded-full bg-stone-300 dark:bg-gray-600 flex items-center justify-center text-[10px] font-bold text-white">
                {m.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-xs text-stone-600 dark:text-gray-300 max-w-[80px] truncate">{m.name}</span>
          </div>
        ))}
        {group.memberCount > 6 && (
          <div className="flex items-center px-2.5 py-1 rounded-full bg-stone-50 dark:bg-gray-700 text-xs text-stone-500 dark:text-gray-400">
            +{group.memberCount - 6}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 pt-3 border-t border-stone-100 dark:border-gray-700">
        <button
          onClick={() => onCopyInvite(group)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-700 transition-colors"
        >
          <Link2 size={14} />
          Пригласить
        </button>
        {!isLeader && (
          <button
            onClick={() => onLeave(group.id)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            <LogOut size={14} />
            Покинуть
          </button>
        )}
      </div>
    </motion.div>
  );
};

// ─── Main Page ───────────────────────────────────────────────────────────────

const GroupsPage: React.FC = () => {
  const [groups, setGroups] = useState<VolunteerGroupInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  const loadGroups = useCallback(async () => {
    try {
      const data = await groupsApi.getMyGroups();
      setGroups(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    const code = params.get('join');
    if (code) {
      setJoinCode(code);
    }
  }, []);

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const result = await groupsApi.joinByInviteCode(joinCode.trim());
      toast.success(`Вы присоединились к группе "${result.groupName}"!`);
      setJoinCode('');
      loadGroups();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось присоединиться');
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async (groupId: string) => {
    try {
      await groupsApi.leaveGroup(groupId);
      toast.success('Вы вышли из группы');
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ошибка');
    }
  };

  const handleCopyInvite = async (group: VolunteerGroupInfo) => {
    const url = `${window.location.origin}/#/volunteer/groups?join=${group.inviteCode}`;
    await navigator.clipboard.writeText(url);
    toast.success('Ссылка-приглашение скопирована!');
  };

  return (
    <PageContainer className="pb-20">
      <div className="max-w-3xl mx-auto">
        <div className="mb-10">
          <h1 className="text-4xl md:text-5xl font-serif text-stone-900 dark:text-gray-100 tracking-tight">
            Группы волонтёров
          </h1>
          <p className="mt-3 text-stone-500 dark:text-gray-400 text-lg">
            Объединяйтесь в группы и подавайте заявки вместе
          </p>
        </div>

        {/* Join Group */}
        <div className="mb-8 bg-white dark:bg-gray-800 rounded-2xl border border-stone-200 dark:border-gray-700 p-6">
          <div className="flex items-center gap-2 mb-4">
            <UserPlus size={18} className="text-stone-500 dark:text-gray-400" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
              Присоединиться
            </h2>
          </div>
          <div className="flex gap-3">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Введите код приглашения"
              className="flex-1 px-4 py-3 rounded-xl border border-stone-200 dark:border-gray-600 bg-stone-50 dark:bg-gray-700 text-stone-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
            />
            <Button onClick={handleJoin} disabled={!joinCode.trim() || joining}>
              {joining ? <Loader2 size={18} className="animate-spin" /> : 'Войти'}
            </Button>
          </div>
        </div>

        {/* My Groups */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
            Мои группы
          </h2>
          <Button onClick={() => setShowCreate(true)} variant="secondary" className="text-sm">
            <Plus size={16} />
            Создать группу
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-stone-400 dark:text-gray-500" />
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-16 bg-stone-50 dark:bg-gray-800 rounded-2xl border border-dashed border-stone-300 dark:border-gray-600">
            <Users size={40} className="mx-auto text-stone-300 dark:text-gray-600 mb-4" />
            <p className="text-stone-500 dark:text-gray-400 text-lg font-serif">У вас пока нет групп</p>
            <p className="mt-2 text-sm text-stone-400 dark:text-gray-500">
              Создайте группу или присоединитесь по коду приглашения
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
              {groups.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  onLeave={handleLeave}
                  onCopyInvite={handleCopyInvite}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showCreate && (
          <CreateGroupModal
            onClose={() => setShowCreate(false)}
            onCreated={() => loadGroups()}
          />
        )}
      </AnimatePresence>
    </PageContainer>
  );
};

export default GroupsPage;
