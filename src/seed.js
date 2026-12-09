export const STATUSES = ['new', 'in_progress', 'review', 'done'];

export function uid(prefix = 'id') {
  return prefix + '-' + Math.random().toString(36).slice(2, 9);
}

export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function seedState() {
  const now = new Date().toISOString();
  return {
    version: 1,
    company: {
      name: 'H Company',
      domainEn: 'Design & automation studio',
      domainAr: 'استوديو تصميم وأتمتة',
      taglineEn: 'Design and automation studio - demo workspace',
      taglineAr: 'استوديو تصميم وأتمتة - مساحة عمل تجريبية',
    },
    language: 'en',
    departments: [
      { id: 'dept-mgmt', nameEn: 'Management', nameAr: 'الإدارة', color: '#6ea8fe', x: -7, z: -4.2, w: 5, d: 3.4 },
      { id: 'dept-ops', nameEn: 'Operations', nameAr: 'التشغيل', color: '#46c48a', x: -7, z: 2.6, w: 5, d: 3.4 },
      { id: 'dept-prod', nameEn: 'Production', nameAr: 'الإنتاج والتنفيذ', color: '#f0b429', x: 0, z: 2.6, w: 5, d: 3.4 },
      { id: 'dept-sales', nameEn: 'Marketing & Sales', nameAr: 'التسويق والمبيعات', color: '#ff8f6b', x: 6.5, z: 2.6, w: 5, d: 3.4 },
      { id: 'dept-support', nameEn: 'Customer Support', nameAr: 'خدمة العملاء', color: '#b98bff', x: 0, z: -4.2, w: 5, d: 3.4 },
    ],
    members: [
      {
        id: 'mem-mgmt', deptId: 'dept-mgmt', kind: 'demo', color: '#6ea8fe', status: 'available',
        nameEn: 'Management Lead (demo)', nameAr: 'مسؤول الإدارة (تجريبي)',
        roleEn: 'Management', roleAr: 'إدارة',
        respEn: 'Sets priorities, approves deliveries, owns the handoff between departments.',
        respAr: 'يحدد الأولويات، يعتمد التسليم، ويملك التسليم بين الأقسام.',
        lastUpdateEn: 'Demo role created with the sample office.',
        lastUpdateAr: 'دور تجريبي أُنشئ مع المكتب النموذجي.',
        updatedAt: now,
      },
      {
        id: 'mem-ops', deptId: 'dept-ops', kind: 'demo', color: '#46c48a', status: 'busy',
        nameEn: 'Operations Lead (demo)', nameAr: 'مسؤول التشغيل (تجريبي)',
        roleEn: 'Operations', roleAr: 'تشغيل',
        respEn: 'Runs the delivery checklist, tracks deadlines, keeps the board current.',
        respAr: 'يدير قائمة التسليم، يتابع المواعيد، ويحدّث لوحة المهام.',
        lastUpdateEn: 'Demo role created with the sample office.',
        lastUpdateAr: 'دور تجريبي أُنشئ مع المكتب النموذجي.',
        updatedAt: now,
      },
      {
        id: 'mem-prod', deptId: 'dept-prod', kind: 'demo', color: '#f0b429', status: 'available',
        nameEn: 'Production Lead (demo)', nameAr: 'مسؤول الإنتاج (تجريبي)',
        roleEn: 'Production', roleAr: 'إنتاج وتنفيذ',
        respEn: 'Builds the work and attaches the required output before review.',
        respAr: 'ينفذ الشغل ويرفق المخرج المطلوب قبل المراجعة.',
        lastUpdateEn: 'Demo role created with the sample office.',
        lastUpdateAr: 'دور تجريبي أُنشئ مع المكتب النموذجي.',
        updatedAt: now,
      },
      {
        id: 'mem-sales', deptId: 'dept-sales', kind: 'demo', color: '#ff8f6b', status: 'away',
        nameEn: 'Sales Lead (demo)', nameAr: 'مسؤول المبيعات (تجريبي)',
        roleEn: 'Marketing & Sales', roleAr: 'تسويق ومبيعات',
        respEn: 'Owns the lead list, follows up, and hands won deals to production.',
        respAr: 'يملك قائمة العملاء المحتملين، يتابعهم، ويسلم الصفقات للإنتاج.',
        lastUpdateEn: 'Demo role created with the sample office.',
        lastUpdateAr: 'دور تجريبي أُنشئ مع المكتب النموذجي.',
        updatedAt: now,
      },
      {
        id: 'mem-support', deptId: 'dept-support', kind: 'demo', color: '#b98bff', status: 'available',
        nameEn: 'Support Lead (demo)', nameAr: 'مسؤول خدمة العملاء (تجريبي)',
        roleEn: 'Customer Support', roleAr: 'خدمة عملاء',
        respEn: 'Answers clients, logs issues, escalates anything that needs a decision.',
        respAr: 'يرد على العملاء، يسجل المشاكل، ويصعّد ما يحتاج قرارًا.',
        lastUpdateEn: 'Demo role created with the sample office.',
        lastUpdateAr: 'دور تجريبي أُنشئ مع المكتب النموذجي.',
        updatedAt: now,
      },
    ],
    tasks: [
      {
        id: 'task-1', title: 'Define the service packages', project: 'Brand setup',
        ownerId: 'mem-mgmt', due: todayISO(1), status: 'in_progress',
        output: 'One-page offer sheet', handoffs: [], demo: true,
        createdAt: now, updatedAt: now,
      },
      {
        id: 'task-2', title: 'Set up the delivery checklist', project: 'Operations',
        ownerId: 'mem-ops', due: todayISO(0), status: 'new',
        output: 'Checklist template', handoffs: [], demo: true,
        createdAt: now, updatedAt: now,
      },
      {
        id: 'task-3', title: 'Draft the first case study', project: 'Marketing',
        ownerId: 'mem-prod', due: todayISO(-2), status: 'in_progress',
        output: 'Case study draft', handoffs: [], demo: true,
        createdAt: now, updatedAt: now,
      },
      {
        id: 'task-4', title: 'Follow up with 3 warm leads', project: 'Sales',
        ownerId: 'mem-sales', due: todayISO(0), status: 'review',
        output: 'Lead notes', demo: true,
        createdAt: now, updatedAt: now,
        handoffs: [{
          at: now, fromOwnerId: 'mem-sales', toOwnerId: 'mem-mgmt', statusFrom: 'in_progress', statusTo: 'review',
          deliveredEn: 'Lead notes with 3 follow-ups', deliveredAr: 'ملاحظات العملاء مع ٣ متابعات',
          nextStepEn: 'Management reviews the follow-up plan', nextStepAr: 'الإدارة تراجع خطة المتابعة',
        }],
      },
      {
        id: 'task-5', title: 'Write the support reply templates', project: 'Support',
        ownerId: 'mem-support', due: todayISO(3), status: 'new',
        output: 'Template set', handoffs: [], demo: true,
        createdAt: now, updatedAt: now,
      },
    ],
    leads: [
      { id: 'lead-1', name: 'Sample lead A (demo)', stage: 'new', lastContact: todayISO(-1), nextActionEn: 'Send intro message', nextActionAr: 'إرسال رسالة تعريفية', nextDate: todayISO(1), demo: true },
      { id: 'lead-2', name: 'Sample lead B (demo)', stage: 'contacted', lastContact: todayISO(-4), nextActionEn: 'Share the offer sheet', nextActionAr: 'مشاركة عرض الخدمة', nextDate: todayISO(0), demo: true },
      { id: 'lead-3', name: 'Sample lead C (demo)', stage: 'proposal', lastContact: todayISO(-6), nextActionEn: 'Chase the decision', nextActionAr: 'متابعة القرار', nextDate: todayISO(2), demo: true },
    ],
    createdAt: now,
  };
}

export function emptyState(language = 'en') {
  const s = seedState();
  return { ...s, members: [], tasks: [], leads: [], departments: s.departments.slice(0, 1) };
}
