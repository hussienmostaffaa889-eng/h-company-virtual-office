import React, { useEffect, useMemo, useRef, useState } from 'react';
import Office3D from './Office3D.jsx';
import { seedState, uid, todayISO, STATUSES } from './seed.js';
import { makeT, loc } from './i18n.js';

const LS_KEY = 'hco-state-v1';

function StatusPill({ status, t }) {
  return <span className={'pill st-' + status}>{t('st_' + status)}</span>;
}

function KindBadge({ kind, t }) {
  if (kind === 'demo') return <span className="badge demo">{t('demoBadge')}</span>;
  if (kind === 'staff') return <span className="badge staff">{t('staffBadge')}</span>;
  return <span className="badge ai">AI</span>;
}

export default function App() {
  const [state, setState] = useState(null);
  const [lang, setLang] = useState('en');
  const [view, setView] = useState('office');
  const [loadError, setLoadError] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [lastSaved, setLastSaved] = useState(null);
  const [selMember, setSelMember] = useState(null);
  const [selDept, setSelDept] = useState(null);
  const [taskEdit, setTaskEdit] = useState(null);
  const [sceneError, setSceneError] = useState(false);
  const [wide, setWide] = useState(typeof window !== 'undefined' ? window.innerWidth >= 900 : true);

  const t = useMemo(() => makeT(lang), [lang]);
  const saveTimer = useRef(null);
  const pending = useRef(null);

  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Load state
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        if (!alive) return;
        if (data.state) {
          setState(data.state);
          setLang(data.state.language || 'en');
          setLastSaved(data.updatedAt);
          localStorage.setItem(LS_KEY, JSON.stringify(data.state));
          if (window.innerWidth < 900) setView('board');
        } else {
          const seed = seedState();
          setState(seed);
          setLang(seed.language);
          await fetch('/api/state', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state: seed }),
          });
          setLastSaved(new Date().toISOString());
          if (window.innerWidth < 900) setView('board');
        }
      } catch (err) {
        const cached = localStorage.getItem(LS_KEY);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            setState(parsed);
            setLang(parsed.language || 'en');
          } catch (e) {
            setLoadError(true);
          }
        } else {
          setLoadError(true);
          setState(seedState());
        }
      }
    })();
    return () => { alive = false; };
  }, []);

  async function flush() {
    const snapshot = pending.current;
    if (!snapshot) return;
    try {
      const res = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: snapshot }),
      });
      if (!res.ok) throw new Error('save failed ' + res.status);
      const data = await res.json();
      pending.current = null;
      setSaveStatus('saved');
      setLastSaved(data.updatedAt || new Date().toISOString());
      localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
    } catch (err) {
      setSaveStatus('error');
    }
  }

  function commit(updater) {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      pending.current = next;
      localStorage.setItem(LS_KEY, JSON.stringify(next));
      setSaveStatus('saving');
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(flush, 500);
      return next;
    });
  }

  function changeLang(next) {
    setLang(next);
    commit((prev) => ({ ...prev, language: next }));
  }

  if (!state) {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="logo-mark">H</div>
          <p>{t('loading')}</p>
        </div>
      </div>
    );
  }

  const members = state.members || [];
  const tasks = state.tasks || [];
  const departments = state.departments || [];
  const leads = state.leads || [];
  const memberById = (id) => members.find((m) => m.id === id);
  const deptById = (id) => departments.find((d) => d.id === id);

  const today = todayISO(0);
  const overdue = tasks.filter((x) => x.status !== 'done' && x.due && x.due < today);
  const dueToday = tasks.filter((x) => x.status !== 'done' && x.due === today);
  const needsOwner = tasks.filter((x) => x.status === 'review');

  function saveTask(task) {
    const now = new Date().toISOString();
    commit((prev) => {
      const exists = prev.tasks.find((x) => x.id === task.id);
      let nextTask = { ...task, updatedAt: now };
      if (exists) {
        const statusChanged = exists.status !== task.status;
        const ownerChanged = exists.ownerId !== task.ownerId;
        if (statusChanged || ownerChanged) {
          const handoffs = exists.handoffs ? exists.handoffs.slice() : [];
          handoffs.push({
            at: now,
            fromOwnerId: exists.ownerId,
            toOwnerId: task.ownerId,
            statusFrom: exists.status,
            statusTo: task.status,
            deliveredEn: task.output || '',
            deliveredAr: task.output || '',
            nextStepEn: nextStepFor(task.status, 'en'),
            nextStepAr: nextStepFor(task.status, 'ar'),
          });
          nextTask.handoffs = handoffs;
        }
        return { ...prev, tasks: prev.tasks.map((x) => (x.id === task.id ? nextTask : x)) };
      }
      return { ...prev, tasks: [...prev.tasks, { ...nextTask, createdAt: now, handoffs: [] }] };
    });
    setTaskEdit(null);
  }

  function nextStepFor(status, l) {
    if (l === 'ar') {
      if (status === 'review') return 'مراجعة المخرج المسلَّم';
      if (status === 'done') return 'تم الإغلاق';
      if (status === 'in_progress') return 'تنفيذ المخرج المطلوب';
      return 'بدء التنفيذ';
    }
    if (status === 'review') return 'Review the delivered output';
    if (status === 'done') return 'Closed';
    if (status === 'in_progress') return 'Produce the required output';
    return 'Start the work';
  }

  function updateTaskField(id, patch) {
    commit((prev) => ({
      ...prev,
      tasks: prev.tasks.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x)),
    }));
  }

  function moveTask(id, status) {
    const task = tasks.find((x) => x.id === id);
    if (!task) return;
    const now = new Date().toISOString();
    commit((prev) => ({
      ...prev,
      tasks: prev.tasks.map((x) =>
        x.id === id
          ? {
              ...x,
              status,
              updatedAt: now,
              handoffs: [
                ...(x.handoffs || []),
                {
                  at: now,
                  fromOwnerId: x.ownerId,
                  toOwnerId: x.ownerId,
                  statusFrom: x.status,
                  statusTo: status,
                  deliveredEn: x.output || '',
                  deliveredAr: x.output || '',
                  nextStepEn: nextStepFor(status, 'en'),
                  nextStepAr: nextStepFor(status, 'ar'),
                },
              ],
            }
          : x
      ),
    }));
  }

  function deleteTask(id) {
    commit((prev) => ({ ...prev, tasks: prev.tasks.filter((x) => x.id !== id) }));
    setTaskEdit(null);
  }

  function updateMember(id, patch) {
    commit((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m)),
    }));
  }

  function addMember() {
    const id = uid('mem');
    const palette = ['#6ea8fe', '#46c48a', '#f0b429', '#ff8f6b', '#b98bff', '#4dd0e1'];
    commit((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          id,
          deptId: (prev.departments[0] || {}).id || null,
          kind: 'demo',
          color: palette[prev.members.length % palette.length],
          status: 'available',
          nameEn: 'New teammate',
          nameAr: 'عضو جديد',
          roleEn: '',
          roleAr: '',
          respEn: '',
          respAr: '',
          lastUpdateEn: 'Created in Settings.',
          lastUpdateAr: 'أُنشئ من الإعدادات.',
          updatedAt: new Date().toISOString(),
        },
      ],
    }));
    return id;
  }

  function deleteMember(id) {
    commit((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== id),
      tasks: prev.tasks.map((x) => (x.ownerId === id ? { ...x, ownerId: '' } : x)),
    }));
    setSelMember(null);
  }

  function addDept() {
    const id = uid('dept');
    const palette = ['#4dd0e1', '#ff8f6b', '#8bc34a', '#b98bff', '#6ea8fe'];
    commit((prev) => ({
      ...prev,
      departments: [
        ...prev.departments,
        {
          id,
          nameEn: 'New department',
          nameAr: 'قسم جديد',
          color: palette[prev.departments.length % palette.length],
          x: 0, z: 0, w: 4.4, d: 3.2,
        },
      ],
    }));
  }

  function updateDept(id, patch) {
    commit((prev) => ({
      ...prev,
      departments: prev.departments.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  }

  function deleteDept(id) {
    commit((prev) => ({
      ...prev,
      departments: prev.departments.filter((d) => d.id !== id),
      members: prev.members.map((m) => (m.deptId === id ? { ...m, deptId: null } : m)),
    }));
  }

  function resetDemo() {
    if (!window.confirm(t('confirmReset'))) return;
    const seed = seedState();
    commit({ ...seed, language: lang });
  }

  function deleteDemo() {
    if (!window.confirm(t('confirmDeleteDemo'))) return;
    commit((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.kind !== 'demo'),
      tasks: prev.tasks.filter((x) => !x.demo),
      leads: prev.leads.filter((l) => !l.demo),
    }));
  }

  const selectedMember = selMember ? memberById(selMember) : null;
  const selectedDept = selDept ? deptById(selDept) : null;
  const openTaskCount = tasks.filter((x) => x.status !== 'done').length;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo-mark">H</div>
          <div className="brand-text">
            <strong>{state.company.name || 'H Company'}</strong>
            <span>{lang === 'ar' ? state.company.domainAr : state.company.domainEn}</span>
          </div>
        </div>
        <nav className="nav">
          <button className={view === 'office' ? 'on' : ''} onClick={() => setView('office')}>{t('nav_office')}</button>
          <button className={view === 'board' ? 'on' : ''} onClick={() => setView('board')}>
            {t('nav_board')}<span className="count">{openTaskCount}</span>
          </button>
          <button className={view === 'team' ? 'on' : ''} onClick={() => setView('team')}>{t('nav_team')}</button>
          <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}>{t('nav_settings')}</button>
        </nav>
        <div className="topbar-right">
          <span className={'save-chip ' + saveStatus}>
            {saveStatus === 'saving' ? t('saving') : saveStatus === 'error' ? t('saveError') : saveStatus === 'saved' ? t('saved') : ''}
            {saveStatus === 'error' && <button onClick={flush}>{t('retry')}</button>}
          </span>
          <button className="lang-btn" onClick={() => changeLang(lang === 'en' ? 'ar' : 'en')}>{t('lang_switch')}</button>
        </div>
      </header>

      {loadError && <div className="banner warn">{t('loadingError')}</div>}

      {view === 'office' && (
        <main className="stage-row">
          <div className="stage">
          {sceneError ? (
            <div className="scene-fallback">
              <p>{t('mobileNote')}</p>
              <button className="btn" onClick={() => setView('board')}>{t('nav_board')}</button>
            </div>
          ) : (
            <Office3D
              members={members}
              departments={departments}
              tasks={tasks}
              lang={lang}
              onSelectMember={(id) => setSelMember(id)}
              onSelectDept={(id) => setSelDept(id)}
              onError={() => setSceneError(true)}
            />
          )}
          <div className="hint">{t('hint3d')}</div>
          {!wide && (
            <button className="btn ghost mobile-open" onClick={() => setView('board')}>{t('nav_board')}</button>
          )}
          <div className="scene-legend">
            <span className="legend-head">{lang === 'ar' ? 'الأقسام' : 'Departments'}</span>
            <div className="legend-grid">
              {departments.map((d) => (
                <button key={d.id} className="legend-item" onClick={() => setSelDept(d.id)}>
                  <i style={{ background: d.color }} />
                  <span>{loc(d, 'name', lang)}</span>
                </button>
              ))}
            </div>
          </div>

          </div>
          {selectedMember && (
            <MemberPanel
              docked
              member={selectedMember}
              tasks={tasks.filter((x) => x.ownerId === selectedMember.id)}
              dept={deptById(selectedMember.deptId)}
              t={t}
              lang={lang}
              onClose={() => setSelMember(null)}
              onStatus={(status) => updateMember(selectedMember.id, { status })}
              onNote={(note) =>
                updateMember(selectedMember.id, lang === 'ar' ? { lastUpdateAr: note } : { lastUpdateEn: note })
              }
            />
          )}

          {selectedDept && (
            <DeptPanel
              docked
              dept={selectedDept}
              members={members.filter((m) => m.deptId === selectedDept.id)}
              tasks={tasks.filter((x) => {
                const m = memberById(x.ownerId);
                return m && m.deptId === selectedDept.id;
              })}
              t={t}
              lang={lang}
              onClose={() => setSelDept(null)}
              onSelectMember={(id) => { setSelDept(null); setSelMember(id); }}
            />
          )}
        </main>
      )}

      {view === 'board' && (
        <main className="board-wrap">
          <section className="today-strip">
            <div className="today-col">
              <h3>{t('overdue')}<span className="count bad">{overdue.length}</span></h3>
              {overdue.length === 0 && <p className="muted">{t('nothingToday')}</p>}
              {overdue.map((x) => (
                <button key={x.id} className="mini-task" onClick={() => setTaskEdit(x)}>
                  <strong>{x.title}</strong>
                  <span>{x.due}</span>
                </button>
              ))}
            </div>
            <div className="today-col">
              <h3>{t('dueToday')}<span className="count">{dueToday.length}</span></h3>
              {dueToday.length === 0 && <p className="muted">{t('nothingToday')}</p>}
              {dueToday.map((x) => (
                <button key={x.id} className="mini-task" onClick={() => setTaskEdit(x)}>
                  <strong>{x.title}</strong>
                  <span>{memberById(x.ownerId) ? loc(memberById(x.ownerId), 'name', lang) : '—'}</span>
                </button>
              ))}
            </div>
            <div className="today-col">
              <h3>{t('needsOwner')}<span className="count">{needsOwner.length}</span></h3>
              {needsOwner.length === 0 && <p className="muted">{t('nothingToday')}</p>}
              {needsOwner.map((x) => (
                <button key={x.id} className="mini-task" onClick={() => setTaskEdit(x)}>
                  <strong>{x.title}</strong>
                  <span>{x.output}</span>
                </button>
              ))}
            </div>
          </section>

          <div className="board-head">
            <h2>{t('nav_board')}</h2>
            <p className="muted">{t('boardHint')}</p>
            <button className="btn" onClick={() => setTaskEdit({ title: '', project: '', ownerId: '', due: todayISO(1), status: 'new', output: '', id: uid('task') })}>
              + {t('addTask')}
            </button>
          </div>

          <div className="columns">
            {STATUSES.map((status) => (
              <div className="column" key={status}>
                <div className={'column-head st-' + status}>
                  <span>{t('st_' + status)}</span>
                  <span className="count">{tasks.filter((x) => x.status === status).length}</span>
                </div>
                {tasks.filter((x) => x.status === status).map((task) => (
                  <article className="task-card" key={task.id}>
                    <header>
                      <strong>{task.title || '—'}</strong>
                      {task.demo && <span className="badge demo">{t('demoBadge')}</span>}
                    </header>
                    {task.project && <p className="proj">{task.project}</p>}
                    <div className="task-meta">
                      <span className={'due' + (task.status !== 'done' && task.due && task.due < today ? ' late' : '')}>{task.due || '—'}</span>
                      <span className="owner">
                        {task.ownerId && memberById(task.ownerId) ? loc(memberById(task.ownerId), 'name', lang) : '—'}
                      </span>
                    </div>
                    {task.output && <p className="output">{t('requiredOutput')}: {task.output}</p>}
                    {task.handoffs && task.handoffs.length > 0 && (
                      <p className="last-handoff">
                        {t('handoffLog')}: {loc(task.handoffs[task.handoffs.length - 1], 'delivered', lang) || '—'}
                      </p>
                    )}
                    <div className="card-actions">
                      <select value={task.status} onChange={(e) => moveTask(task.id, e.target.value)}>
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{t('st_' + s)}</option>
                        ))}
                      </select>
                      <button className="btn small" onClick={() => setTaskEdit(task)}>{t('edit')}</button>
                    </div>
                  </article>
                ))}
                {tasks.filter((x) => x.status === status).length === 0 && <p className="muted empty">{t('emptyTasks')}</p>}
              </div>
            ))}
          </div>

          <section className="leads">
            <div className="board-head">
              <h2>{t('leads')}</h2>
              <button
                className="btn small"
                onClick={() =>
                  commit((prev) => ({
                    ...prev,
                    leads: [
                      ...prev.leads,
                      { id: uid('lead'), name: t('leadName'), stage: 'new', lastContact: todayISO(0), nextActionEn: '', nextActionAr: '', nextDate: todayISO(3), demo: true },
                    ],
                  }))
                }
              >
                + {t('addLead')}
              </button>
            </div>
            <table className="leads-table">
              <thead>
                <tr>
                  <th>{t('leadName')}</th>
                  <th>{t('leadsStage')}</th>
                  <th>{t('leadsLast')}</th>
                  <th>{t('leadsNext')}</th>
                  <th>{t('leadsDate')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <input
                        value={lead.name}
                        onChange={(e) =>
                          commit((prev) => ({ ...prev, leads: prev.leads.map((l) => (l.id === lead.id ? { ...l, name: e.target.value } : l)) }))
                        }
                      />
                    </td>
                    <td>
                      <select
                        value={lead.stage}
                        onChange={(e) =>
                          commit((prev) => ({ ...prev, leads: prev.leads.map((l) => (l.id === lead.id ? { ...l, stage: e.target.value } : l)) }))
                        }
                      >
                        {['new', 'contacted', 'proposal', 'won', 'lost'].map((s) => (
                          <option key={s} value={s}>{t('stage_' + s)}</option>
                        ))}
                      </select>
                    </td>
                    <td>{lead.lastContact}</td>
                    <td>
                      <input
                        value={lang === 'ar' ? lead.nextActionAr : lead.nextActionEn}
                        onChange={(e) =>
                          commit((prev) => ({
                            ...prev,
                            leads: prev.leads.map((l) =>
                              l.id === lead.id ? { ...l, [lang === 'ar' ? 'nextActionAr' : 'nextActionEn']: e.target.value } : l
                            ),
                          }))
                        }
                      />
                    </td>
                    <td>{lead.nextDate}</td>
                    <td>
                      <button
                        className="btn tiny danger"
                        onClick={() => commit((prev) => ({ ...prev, leads: prev.leads.filter((l) => l.id !== lead.id) }))}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </main>
      )}

      {view === 'team' && (
        <main className="team-wrap">
          <div className="board-head">
            <h2>{t('nav_team')}</h2>
            <p className="muted">{t('demoNote')}</p>
          </div>
          <div className="team-grid">
            {members.length === 0 && <p className="muted">{t('emptyTeam')}</p>}
            {members.map((m) => (
              <button key={m.id} className="member-card" onClick={() => setSelMember(m.id)}>
                <div className="avatar-dot" style={{ background: m.color }}>
                  {(loc(m, 'name', lang) || '?').slice(0, 1)}
                </div>
                <div className="member-body">
                  <div className="member-line">
                    <strong>{loc(m, 'name', lang)}</strong>
                    <KindBadge kind={m.kind} t={t} />
                  </div>
                  <span className="muted">{loc(m, 'role', lang) || '—'}</span>
                  <span className={'status-dot ' + m.status}>{t('status_' + m.status)}</span>
                  <span className="muted small">
                    {tasks.filter((x) => x.ownerId === m.id && x.status !== 'done').length} · {t('openTasks')}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </main>
      )}

      {view === 'settings' && (
        <Settings
          state={state}
          t={t}
          lang={lang}
          onLang={changeLang}
          onCompany={(patch) => commit((prev) => ({ ...prev, company: { ...prev.company, ...patch } }))}
          onMember={updateMember}
          onAddMember={addMember}
          onDeleteMember={deleteMember}
          onAddDept={addDept}
          onDept={updateDept}
          onDeleteDept={deleteDept}
          onResetDemo={resetDemo}
          onDeleteDemo={deleteDemo}
          lastSaved={lastSaved}
        />
      )}

      {selectedMember && view !== 'office' && (
        <MemberPanel
          member={selectedMember}
          tasks={tasks.filter((x) => x.ownerId === selectedMember.id)}
          dept={deptById(selectedMember.deptId)}
          t={t}
          lang={lang}
          onClose={() => setSelMember(null)}
          onStatus={(status) => updateMember(selectedMember.id, { status })}
          onNote={(note) => updateMember(selectedMember.id, lang === 'ar' ? { lastUpdateAr: note } : { lastUpdateEn: note })}
        />
      )}

      {taskEdit && (
        <TaskModal
          task={taskEdit}
          members={members}
          t={t}
          lang={lang}
          onClose={() => setTaskEdit(null)}
          onSave={saveTask}
          onDelete={deleteTask}
        />
      )}
    </div>
  );
}

function MemberPanel({ member, tasks, dept, t, lang, onClose, onStatus, onNote, docked }) {
  const [note, setNote] = useState('');
  return (
    <aside className={'panel' + (docked ? ' docked' : '')}>
      <header className="panel-head">
        <div className="avatar-dot big" style={{ background: member.color }}>{(loc(member, 'name', lang) || '?').slice(0, 1)}</div>
        <div>
          <h3>{loc(member, 'name', lang)}</h3>
          <div className="panel-sub">
            <KindBadge kind={member.kind} t={t} />
            <span className={'status-dot ' + member.status}>{t('status_' + member.status)}</span>
          </div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label={t('close')}>×</button>
      </header>
      <div className="panel-body">
        <dl>
          <dt>{t('role')}</dt>
          <dd>{loc(member, 'role', lang) || '—'}</dd>
          <dt>{t('department')}</dt>
          <dd>{dept ? loc(dept, 'name', lang) : '—'}</dd>
          <dt>{t('responsibilities')}</dt>
          <dd>{loc(member, 'resp', lang) || '—'}</dd>
          <dt>{t('availability')}</dt>
          <dd>
            <select value={member.status} onChange={(e) => onStatus(e.target.value)}>
              {['available', 'busy', 'away'].map((s) => (
                <option key={s} value={s}>{t('status_' + s)}</option>
              ))}
            </select>
            <span className="muted tiny"> {t('hint2d') ? '' : ''}</span>
          </dd>
        </dl>
        <h4>{t('currentTasks')}</h4>
        {tasks.length === 0 && <p className="muted">{t('noTasks')}</p>}
        <ul className="task-list">
          {tasks.map((x) => (
            <li key={x.id}>
              <StatusPill status={x.status} t={t} />
              <span>{x.title}</span>
              <span className="muted tiny">{x.due}</span>
            </li>
          ))}
        </ul>
        <h4>{t('lastUpdate')}</h4>
        <p className="muted small">{loc(member, 'lastUpdate', lang) || '—'}</p>
        <div className="note-row">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('lastUpdate')} />
          <button
            className="btn small"
            onClick={() => { if (note.trim()) { onNote(note.trim()); setNote(''); } }}
          >
            {t('save')}
          </button>
        </div>
        {member.kind === 'demo' && <p className="muted tiny">{t('kindHint')}</p>}
      </div>
    </aside>
  );
}

function DeptPanel({ dept, members, tasks, t, lang, onClose, onSelectMember, docked }) {
  return (
    <aside className={'panel' + (docked ? ' docked' : '')}>
      <header className="panel-head">
        <div className="avatar-dot big" style={{ background: dept.color }}>{(loc(dept, 'name', lang) || '?').slice(0, 1)}</div>
        <div>
          <h3>{loc(dept, 'name', lang)}</h3>
          <div className="panel-sub muted small">
            {members.length} {t('membersCount')} · {tasks.filter((x) => x.status !== 'done').length} {t('openTasks')}
          </div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label={t('close')}>×</button>
      </header>
      <div className="panel-body">
        <h4>{t('membersTitle')}</h4>
        {members.length === 0 && <p className="muted">{t('emptyTeam')}</p>}
        <ul className="task-list">
          {members.map((m) => (
            <li key={m.id}>
              <button className="link" onClick={() => onSelectMember(m.id)}>{loc(m, 'name', lang)}</button>
              <span className={'status-dot ' + m.status}>{t('status_' + m.status)}</span>
            </li>
          ))}
        </ul>
        <h4>{t('openTasks')}</h4>
        {tasks.length === 0 && <p className="muted">{t('emptyTasks')}</p>}
        <ul className="task-list">
          {tasks.map((x) => (
            <li key={x.id}>
              <StatusPill status={x.status} t={t} />
              <span>{x.title}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

function TaskModal({ task, members, t, lang, onClose, onSave, onDelete }) {
  const [draft, setDraft] = useState({ ...task });
  const isNew = !task.createdAt;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="panel-head">
          <h3>{isNew ? t('addTask') : t('edit')}</h3>
          <button className="icon-btn" onClick={onClose}>×</button>
        </header>
        <div className="modal-body">
          <label>
            {t('taskTitle')}
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label>
            {t('project')}
            <input value={draft.project || ''} onChange={(e) => setDraft({ ...draft, project: e.target.value })} />
          </label>
          <label>
            {t('owner')}
            <select value={draft.ownerId || ''} onChange={(e) => setDraft({ ...draft, ownerId: e.target.value })}>
              <option value="">—</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{loc(m, 'name', lang)}</option>
              ))}
            </select>
          </label>
          <label>
            {t('dueDate')}
            <input type="date" value={draft.due || ''} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
          </label>
          <label>
            {t('status')}
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{t('st_' + s)}</option>
              ))}
            </select>
          </label>
          <label>
            {t('requiredOutput')}
            <input value={draft.output || ''} onChange={(e) => setDraft({ ...draft, output: e.target.value })} />
          </label>

          {task.handoffs && task.handoffs.length > 0 && (
            <div className="handoffs">
              <h4>{t('handoffLog')}</h4>
              {task.handoffs.map((h, i) => (
                <div className="handoff" key={i}>
                  <span className="muted tiny">{new Date(h.at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB')}</span>
                  <div>
                    {t('handoffFrom')} {memberName(members, h.fromOwnerId, lang, t)} → {t('handoffTo')} {memberName(members, h.toOwnerId, lang, t)}
                  </div>
                  <div>{t('movedTo')}: {t('st_' + h.statusTo)}</div>
                  {h.deliveredEn || h.deliveredAr ? <div>{t('delivered')}: {lang === 'ar' ? h.deliveredAr : h.deliveredEn}</div> : null}
                  <div className="muted small">{t('nextStep')}: {lang === 'ar' ? h.nextStepAr : h.nextStepEn}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        <footer className="modal-foot">
          {!isNew && <button className="btn danger" onClick={() => onDelete(task.id)}>{t('delete')}</button>}
          <div className="spacer" />
          <button className="btn ghost" onClick={onClose}>{t('cancel')}</button>
          <button className="btn" onClick={() => onSave(draft)} disabled={!draft.title.trim()}>{t('save')}</button>
        </footer>
      </div>
    </div>
  );
}

function memberName(members, id, lang, t) {
  const m = members.find((x) => x.id === id);
  return m ? loc(m, 'name', lang) : '—';
}

function Settings({ state, t, lang, onLang, onCompany, onMember, onAddMember, onDeleteMember, onAddDept, onDept, onDeleteDept, onResetDemo, onDeleteDemo, lastSaved }) {
  return (
    <main className="settings-wrap">
      <section className="card">
        <h2>{t('company')}</h2>
        <div className="grid2">
          <label>{t('companyName')}<input value={state.company.name} onChange={(e) => onCompany({ name: e.target.value })} /></label>
          <label>{t('language')}
            <select value={lang} onChange={(e) => onLang(e.target.value)}>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </label>
          <label>{t('domain')} (EN)<input value={state.company.domainEn} onChange={(e) => onCompany({ domainEn: e.target.value })} /></label>
          <label>{t('domain')} (AR)<input value={state.company.domainAr} onChange={(e) => onCompany({ domainAr: e.target.value })} dir="rtl" /></label>
          <label>{t('tagline')} (EN)<input value={state.company.taglineEn} onChange={(e) => onCompany({ taglineEn: e.target.value })} /></label>
          <label>{t('tagline')} (AR)<input value={state.company.taglineAr} onChange={(e) => onCompany({ taglineAr: e.target.value })} dir="rtl" /></label>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{t('departmentsTitle')}</h2>
          <button className="btn small" onClick={onAddDept}>+ {t('addDept')}</button>
        </div>
        <div className="rows">
          {state.departments.map((d) => (
            <div className="row" key={d.id}>
              <input value={d.nameEn} onChange={(e) => onDept(d.id, { nameEn: e.target.value })} placeholder={t('nameEn')} />
              <input value={d.nameAr} onChange={(e) => onDept(d.id, { nameAr: e.target.value })} placeholder={t('nameAr')} dir="rtl" />
              <input type="color" value={d.color} onChange={(e) => onDept(d.id, { color: e.target.value })} />
              <button className="btn tiny danger" onClick={() => onDeleteDept(d.id)}>{t('delete')}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{t('membersTitle')}</h2>
          <button className="btn small" onClick={onAddMember}>+ {t('addMember')}</button>
        </div>
        <p className="muted small">{t('kindHint')}</p>
        <div className="rows">
          {state.members.map((m) => (
            <div className="row member-row" key={m.id}>
              <input value={m.nameEn} onChange={(e) => onMember(m.id, { nameEn: e.target.value })} placeholder={t('nameEn')} />
              <input value={m.nameAr} onChange={(e) => onMember(m.id, { nameAr: e.target.value })} placeholder={t('nameAr')} dir="rtl" />
              <input value={m.roleEn || ''} onChange={(e) => onMember(m.id, { roleEn: e.target.value })} placeholder={t('role')} />
              <select value={m.deptId || ''} onChange={(e) => onMember(m.id, { deptId: e.target.value || null })}>
                <option value="">—</option>
                {state.departments.map((d) => (
                  <option key={d.id} value={d.id}>{loc(d, 'name', lang)}</option>
                ))}
              </select>
              <select value={m.kind} onChange={(e) => onMember(m.id, { kind: e.target.value })}>
                <option value="demo">{t('kind_demo')}</option>
                <option value="staff">{t('kind_staff')}</option>
              </select>
              <select value={m.status} onChange={(e) => onMember(m.id, { status: e.target.value })}>
                {['available', 'busy', 'away'].map((s) => (
                  <option key={s} value={s}>{t('status_' + s)}</option>
                ))}
              </select>
              <button className="btn tiny danger" onClick={() => onDeleteMember(m.id)}>{t('delete')}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>{t('integrations')}</h2>
        <p className="muted small">{t('integrationsHint')}</p>
        <div className="integration-list">
          {['Google Calendar', 'Slack', 'Notion', 'AI assistant', 'Client portal'].map((name) => (
            <div className="integration" key={name}>
              <span>{name}</span>
              <button className="btn small" disabled>{t('notConnected')}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>{t('permissions')}</h2>
        <p className="muted small">{t('permissionsHint')}</p>
      </section>

      <section className="card">
        <h2>{t('data')}</h2>
        <p className="muted small">{t('dataHint')}</p>
        <p className="muted small">{t('lastSaved')}: {lastSaved ? new Date(lastSaved).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB') : '—'}</p>
        <div className="row-actions">
          <button className="btn ghost" onClick={onResetDemo}>{t('resetDemo')}</button>
          <button className="btn danger" onClick={onDeleteDemo}>{t('deleteDemo')}</button>
        </div>
      </section>
    </main>
  );
}
