(function () {
  'use strict';

  var STORAGE_KEY = 'versaboard_state_v1';
  var PRESENCE_KEY = 'versaboard_presence_v1';
  var CHANNEL_NAME = 'versaboard_realtime_v1';
  var TAB_ID = 'tab_' + Math.random().toString(36).slice(2, 9);

  var BRANDS = {
    facebook:  { name: 'Facebook',            bg: '#2563eb', glyph: 'f' },
    figma:     { name: 'Figma',               bg: '#a855f7', glyph: '❖' },
    pinterest: { name: 'Pinterest',           bg: '#e11d48', glyph: 'P' },
    google:    { name: 'Google Ads Campaign', bg: '#f59e0b', glyph: 'G' },
    dribbble:  { name: 'Dribbble Redesign',   bg: '#ec4899', glyph: '●' },
    webflow:   { name: 'Webflow',             bg: '#4f46e5', glyph: 'W' },
    stripe:    { name: 'Stripe',              bg: '#6366f1', glyph: 'S' }
  };

  var DEFAULT_MEMBERS = [
    { id: 'm1', name: 'Simons Jeffree', role: 'Lead Product Engineer', dept: 'Engineering', color: 'linear-gradient(135deg,#6366f1,#a855f7)', status: 'online' },
    { id: 'm2', name: 'Maya Lin',       role: 'Senior UX Designer',    dept: 'Design',      color: 'linear-gradient(135deg,#ec4899,#f43f5e)', status: 'online' },
    { id: 'm3', name: 'Liam Carter',    role: 'Growth Strategist',     dept: 'Marketing',   color: 'linear-gradient(135deg,#f59e0b,#ef4444)', status: 'online' },
    { id: 'm4', name: 'Aria Patel',     role: 'Product Manager',       dept: 'Product',     color: 'linear-gradient(135deg,#10b981,#06b6d4)', status: 'online' },
    { id: 'm5', name: 'Noah Kim',       role: 'Frontend Architect',    dept: 'Engineering', color: 'linear-gradient(135deg,#3b82f6,#8b5cf6)', status: 'busy' },
    { id: 'm6', name: 'Elena Vance',    role: 'Brand Designer',        dept: 'Design',      color: 'linear-gradient(135deg,#d946ef,#8b5cf6)', status: 'online' },
    { id: 'm7', name: 'Marcus Cole',    role: 'QA & Automation',       dept: 'Engineering', color: 'linear-gradient(135deg,#14b8a6,#3b82f6)', status: 'online' },
    { id: 'm8', name: 'Chloe Park',     role: 'Content Marketing',     dept: 'Marketing',   color: 'linear-gradient(135deg,#f97316,#ec4899)', status: 'busy' }
  ];

  var DEFAULT_TASKS = [
    {
      id: 't1',
      title: 'User Research',
      details: 'Conduct 12 qualitative interviews with enterprise onboarding leads and synthesize top friction points.',
      status: 'todo',
      priority: 'high',
      dueDate: '2026-12-12',
      category: 'Product',
      brand: 'facebook',
      progress: 20,
      assignees: ['m1', 'm2', 'm4'],
      attachments: 4,
      comments: [
        { author: 'Maya Lin', text: 'Interview script v2 is ready for review.', time: '10:15 AM' },
        { author: 'Aria Patel', text: 'Scheduled 4 additional sessions for Thursday.', time: '11:02 AM' }
      ]
    },
    {
      id: 't2',
      title: 'Market Research',
      details: 'Benchmark Q4 paid acquisition funnels across top 5 collaborative SaaS competitors.',
      status: 'todo',
      priority: 'medium',
      dueDate: '2026-12-15',
      category: 'Marketing',
      brand: 'google',
      progress: 35,
      assignees: ['m3', 'm8'],
      attachments: 3,
      comments: [
        { author: 'Liam Carter', text: 'CPC metrics pulled for November.', time: '09:40 AM' }
      ]
    },
    {
      id: 't3',
      title: 'SWOT Analysis',
      details: 'Compile strengths, weaknesses, and differentiation matrix ahead of the winter release.',
      status: 'todo',
      priority: 'low',
      dueDate: '2026-12-18',
      category: 'Product',
      brand: 'webflow',
      progress: 10,
      assignees: ['m4', 'm6'],
      attachments: 2,
      comments: []
    },
    {
      id: 't4',
      title: 'User Personas',
      details: 'Finalize 3 primary buyer and power-user personas with workflow pain points in Figma.',
      status: 'inprogress',
      priority: 'high',
      dueDate: '2026-12-10',
      category: 'Design',
      brand: 'figma',
      progress: 65,
      assignees: ['m2', 'm6', 'm1'],
      attachments: 6,
      comments: [
        { author: 'Elena Vance', text: 'Updated persona cards with telemetry quotes.', time: 'Yesterday' }
      ]
    },
    {
      id: 't5',
      title: 'Visual Inspiration',
      details: 'Curate dark-glass motion references and micro-interaction curves for the workspace refresh.',
      status: 'inprogress',
      priority: 'medium',
      dueDate: '2026-12-14',
      category: 'Design',
      brand: 'dribbble',
      progress: 55,
      assignees: ['m2', 'm5'],
      attachments: 5,
      comments: []
    },
    {
      id: 't6',
      title: 'Setting Style Guide',
      details: 'Standardize elevation tokens, purple glow borders, and accessible focus rings across components.',
      status: 'inprogress',
      priority: 'low',
      dueDate: '2026-12-19',
      category: 'Engineering',
      brand: 'stripe',
      progress: 70,
      assignees: ['m5', 'm7'],
      attachments: 2,
      comments: [
        { author: 'Noah Kim', text: 'CSS variables merged into the UI token sheet.', time: '1:20 PM' }
      ]
    },
    {
      id: 't7',
      title: 'Brand Guide Deck',
      details: 'Deliver updated brand narrative deck, typography scale, and social templates.',
      status: 'completed',
      priority: 'medium',
      dueDate: '2026-12-05',
      category: 'Design',
      brand: 'pinterest',
      progress: 100,
      assignees: ['m6', 'm8'],
      attachments: 7,
      comments: [
        { author: 'Chloe Park', text: 'Approved by marketing leadership!', time: 'Dec 5' }
      ]
    },
    {
      id: 't8',
      title: 'Layout design',
      details: 'Ship responsive Kanban, Table, and Calendar workspace layouts with live drag-and-drop.',
      status: 'completed',
      priority: 'high',
      dueDate: '2026-12-04',
      category: 'Engineering',
      brand: 'dribbble',
      progress: 100,
      assignees: ['m1', 'm2', 'm5'],
      attachments: 4,
      comments: [
        { author: 'Simons Jeffree', text: 'All responsive breakpoints verified.', time: 'Dec 4' }
      ]
    },
    {
      id: 't9',
      title: 'Competitor Analysis',
      details: 'Audit real-time collaboration latency and presence UX across Notion, Linear, and Asana.',
      status: 'completed',
      priority: 'medium',
      dueDate: '2026-12-02',
      category: 'Marketing',
      brand: 'google',
      progress: 100,
      assignees: ['m3', 'm4'],
      attachments: 3,
      comments: []
    }
  ];

  var DEFAULT_ACTIVITY = [
    { id: 'a1', text: 'Simons Jeffree completed "Layout design"', time: 'Just now' },
    { id: 'a2', text: 'Maya Lin updated progress on "User Personas" to 65%', time: '14m ago' },
    { id: 'a3', text: 'Chloe Park approved "Brand Guide Deck"', time: '1h ago' }
  ];

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.members)) {
          return parsed;
        }
      }
    } catch (e) {}
    return {
      tasks: JSON.parse(JSON.stringify(DEFAULT_TASKS)),
      members: JSON.parse(JSON.stringify(DEFAULT_MEMBERS)),
      activity: JSON.parse(JSON.stringify(DEFAULT_ACTIVITY)),
      updatedAt: Date.now()
    };
  }

  var state = loadState();

  var ui = {
    nav: 'tasks',         // 'tasks' | 'analytics' | 'team'
    taskView: 'kanban',   // 'table' | 'kanban' | 'calendar'
    search: '',
    category: 'all',
    priority: 'all',
    assigneeFilter: 'all',
    teamSearch: '',
    teamDept: 'all',
    calYear: 2026,
    calMonth: 11,         // 0-indexed (11 = December)
    detailTaskId: null,
    dragTaskId: null,
    simulate: true,
    unreadActivity: false
  };

  // Real-time channel
  var channel = ('BroadcastChannel' in window) ? new BroadcastChannel(CHANNEL_NAME) : null;

  // DOM helpers
  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return 'No date';
    var parts = iso.split('-');
    if (parts.length !== 3) return iso;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var m = parseInt(parts[1], 10) - 1;
    var d = parseInt(parts[2], 10);
    return (months[m] || '') + ' ' + d + ', ' + parts[0];
  }

  function nowTimeStr() {
    var d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getMember(id) {
    return state.members.find(function (m) { return m.id === id; }) || state.members[0];
  }

  function persistAndBroadcast(actionLabel, flashTaskId, isRemoteOrigin) {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}

    if (!isRemoteOrigin && channel) {
      channel.postMessage({
        type: 'STATE_SYNC',
        sender: TAB_ID,
        state: state,
        actionLabel: actionLabel || '',
        flashTaskId: flashTaskId || null
      });
    }
    $('syncStatusText').textContent = 'Synced at ' + nowTimeStr();
  }

  function logActivity(text, showToastFlag) {
    state.activity.unshift({
      id: 'act_' + Date.now() + Math.random().toString(36).slice(2, 5),
      text: text,
      time: nowTimeStr()
    });
    if (state.activity.length > 30) state.activity.length = 30;
    if ($('activityDrawer').hidden) {
      ui.unreadActivity = true;
      $('activityUnreadDot').hidden = false;
    } else {
      renderActivityDrawer();
    }
    if (showToastFlag) showToast(text);
  }

  function showToast(message) {
    var stack = $('toastStack');
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span class="pulse"></span><span>' + escapeHtml(message) + '</span>';
    stack.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 260);
    }, 3400);
  }

  // Multi-tab presence tracking
  function updatePresence() {
    try {
      var now = Date.now();
      var map = JSON.parse(localStorage.getItem(PRESENCE_KEY) || '{}');
      map[TAB_ID] = now;
      Object.keys(map).forEach(function (k) {
        if (now - map[k] > 9000) delete map[k];
      });
      localStorage.setItem(PRESENCE_KEY, JSON.stringify(map));
      var tabCount = Object.keys(map).length;
      $('tabCountBadge').textContent = tabCount + (tabCount === 1 ? ' tab' : ' tabs');
    } catch (e) {}
  }

  function renderPresenceCluster() {
    var online = state.members.filter(function (m) { return m.status === 'online'; }).slice(0, 5);
    $('presenceCluster').innerHTML = online.map(function (m) {
      return '<div class="presence-avatar" style="background:' + m.color + '" title="' + escapeHtml(m.name + ' (' + m.role + ')') + '">' + escapeHtml(initials(m.name)) + '</div>';
    }).join('');
  }

  // Listen to other tabs
  if (channel) {
    channel.onmessage = function (ev) {
      var msg = ev.data;
      if (!msg || msg.sender === TAB_ID) return;
      if (msg.type === 'STATE_SYNC' && msg.state) {
        state = msg.state;
        renderAll(msg.flashTaskId);
        if (msg.actionLabel) {
          showToast('Synced from another tab: ' + msg.actionLabel);
        }
        $('syncStatusText').textContent = 'Live update at ' + nowTimeStr();
      }
    };
  }

  window.addEventListener('storage', function (ev) {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        var next = JSON.parse(ev.newValue);
        if (next && next.updatedAt > state.updatedAt) {
          state = next;
          renderAll();
          $('syncStatusText').textContent = 'Synced from tab at ' + nowTimeStr();
        }
      } catch (e) {}
    } else if (ev.key === PRESENCE_KEY) {
      updatePresence();
    }
  });

  // Filtering
  function getFilteredTasks() {
    var q = ui.search.trim().toLowerCase();
    return state.tasks.filter(function (t) {
      if (ui.category !== 'all' && t.category !== ui.category) return false;
      if (ui.priority !== 'all' && t.priority !== ui.priority) return false;
      if (ui.assigneeFilter !== 'all' && t.assignees.indexOf(ui.assigneeFilter) === -1) return false;
      if (q) {
        var brandName = (BRANDS[t.brand] && BRANDS[t.brand].name) || '';
        var hay = (t.title + ' ' + t.details + ' ' + t.category + ' ' + brandName).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function updateSidebarCounts() {
    $('navTaskCount').textContent = state.tasks.length;
    $('navTeamCount').textContent = state.members.length;
    $('countHigh').textContent = state.tasks.filter(function (t) { return t.priority === 'high'; }).length;
    $('countMedium').textContent = state.tasks.filter(function (t) { return t.priority === 'medium'; }).length;
    $('countLow').textContent = state.tasks.filter(function (t) { return t.priority === 'low'; }).length;
  }

  // RENDER DISPATCHER
  function renderAll(flashTaskId) {
    updateSidebarCounts();
    renderPresenceCluster();

    var titles = {
      tasks: 'Tasks',
      analytics: 'Analytics Dashboard',
      team: 'Team Management'
    };
    $('pageTitle').textContent = titles[ui.nav] || 'Tasks';
    $('taskViewTabs').style.display = ui.nav === 'tasks' ? 'inline-flex' : 'none';

    if (ui.nav === 'tasks') {
      if (ui.taskView === 'kanban') renderKanban(flashTaskId);
      else if (ui.taskView === 'table') renderTable();
      else renderCalendar();
    } else if (ui.nav === 'analytics') {
      renderAnalytics();
    } else if (ui.nav === 'team') {
      renderTeam();
    }

    if (ui.detailTaskId && !$('detailModalBackdrop').hidden) {
      openDetailModal(ui.detailTaskId);
    }
    if (!$('activityDrawer').hidden) {
      renderActivityDrawer();
    }
  }

  // KANBAN RENDERER
  function renderKanban(flashTaskId) {
    var cols = [
      { key: 'todo', label: 'TO DO' },
      { key: 'inprogress', label: 'IN PROGRESS' },
      { key: 'completed', label: 'COMPLETED' }
    ];
    var filtered = getFilteredTasks();

    var html = '<div class="kanban-board">' + cols.map(function (col) {
      var list = filtered.filter(function (t) { return t.status === col.key; });
      var cardsHtml = list.length ? list.map(function (t) {
        return renderTaskCard(t, flashTaskId === t.id);
      }).join('') : '<div class="empty-col">Drop tasks here or click + Add</div>';

      return (
        '<section class="kanban-col" data-status="' + col.key + '">' +
          '<div class="col-header">' +
            '<div class="col-title-wrap">' +
              '<span class="col-dot ' + col.key + '"></span>' +
              '<span class="col-name">' + col.label + '</span>' +
              '<span class="col-count">' + list.length + '</span>' +
            '</div>' +
            '<button class="col-add-btn" data-col-add="' + col.key + '">+ Add</button>' +
          '</div>' +
          '<div class="col-cards" data-drop-col="' + col.key + '">' + cardsHtml + '</div>' +
        '</section>'
      );
    }).join('') + '</div>';

    $('workspace').innerHTML = html;
    bindKanbanEvents();
  }

  function renderTaskCard(t, isFlashed) {
    var brand = BRANDS[t.brand] || BRANDS.figma;
    var avatars = t.assignees.slice(0, 3).map(function (id) {
      var m = getMember(id);
      return '<span class="avatar-mini" style="background:' + m.color + '" title="' + escapeHtml(m.name) + '">' + escapeHtml(initials(m.name)) + '</span>';
    }).join('');

    var nextStatus = t.status === 'todo' ? 'inprogress' : (t.status === 'inprogress' ? 'completed' : 'todo');
    var nextLabel = t.status === 'todo' ? 'Start' : (t.status === 'inprogress' ? 'Done' : 'Reopen');

    return (
      '<article class="task-card' + (isFlashed ? ' remote-flash' : '') + '" draggable="true" data-task-id="' + t.id + '">' +
        '<div class="card-top">' +
          '<div class="brand-pill">' +
            '<span class="brand-dot-icon" style="background:' + brand.bg + '">' + escapeHtml(brand.glyph) + '</span>' +
            '<span>' + escapeHtml(brand.name) + '</span>' +
          '</div>' +
          '<div class="card-quick-move">' +
            '<button class="move-chip-btn" data-quick-move="' + t.id + '" data-next="' + nextStatus + '" title="Move task">' + nextLabel + '</button>' +
          '</div>' +
        '</div>' +
        '<h3 class="card-title">' + escapeHtml(t.title) + '</h3>' +
        '<div class="card-meta">' +
          '<span class="priority-badge ' + t.priority + '">' + escapeHtml(t.priority) + '</span>' +
          '<span class="date-pill">📅 ' + escapeHtml(formatDate(t.dueDate)) + '</span>' +
        '</div>' +
        '<div class="progress-row">' +
          '<div class="progress-track"><div class="progress-fill' + (t.progress >= 100 ? ' done' : '') + '" style="width:' + t.progress + '%"></div></div>' +
          '<span class="progress-pct">' + t.progress + '%</span>' +
        '</div>' +
        '<div class="card-footer">' +
          '<div class="avatar-stack">' + avatars + '</div>' +
          '<div class="card-stats">' +
            '<span class="card-stat" title="Comments">💬 ' + (t.comments ? t.comments.length : 0) + '</span>' +
            '<span class="card-stat" title="Attachments">📎 ' + (t.attachments || 0) + '</span>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function bindKanbanEvents() {
    var workspace = $('workspace');

    workspace.querySelectorAll('[data-col-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openTaskModal(null, btn.getAttribute('data-col-add'));
      });
    });

    workspace.querySelectorAll('[data-quick-move]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        moveTaskStatus(btn.getAttribute('data-quick-move'), btn.getAttribute('data-next'));
      });
    });

    workspace.querySelectorAll('.task-card').forEach(function (card) {
      var id = card.getAttribute('data-task-id');
      card.addEventListener('click', function () {
        openDetailModal(id);
      });
      card.addEventListener('dragstart', function (e) {
        ui.dragTaskId = id;
        card.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        }
      });
      card.addEventListener('dragend', function () {
        card.classList.remove('dragging');
        ui.dragTaskId = null;
        workspace.querySelectorAll('.kanban-col').forEach(function (c) { c.classList.remove('drag-over'); });
      });
    });

    workspace.querySelectorAll('.kanban-col').forEach(function (col) {
      var status = col.getAttribute('data-status');
      col.addEventListener('dragover', function (e) {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', function (e) {
        if (!col.contains(e.relatedTarget)) {
          col.classList.remove('drag-over');
        }
      });
      col.addEventListener('drop', function (e) {
        e.preventDefault();
        col.classList.remove('drag-over');
        var id = ui.dragTaskId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        if (id) moveTaskStatus(id, status);
      });
    });
  }

  function moveTaskStatus(taskId, newStatus) {
    var task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task || task.status === newStatus) return;
    task.status = newStatus;
    if (newStatus === 'completed') task.progress = 100;
    else if (newStatus === 'inprogress' && task.progress === 0) task.progress = 25;
    else if (newStatus === 'todo' && task.progress === 100) task.progress = 50;

    var labelMap = { todo: 'To Do', inprogress: 'In Progress', completed: 'Completed' };
    var msg = 'Moved "' + task.title + '" to ' + labelMap[newStatus];
    logActivity(msg, false);
    persistAndBroadcast(msg, task.id);
    renderAll(task.id);
  }

  // TABLE VIEW
  function renderTable() {
    var list = getFilteredTasks();
    var rows = list.map(function (t) {
      var avatars = t.assignees.slice(0, 3).map(function (id) {
        var m = getMember(id);
        return '<span class="avatar-mini" style="background:' + m.color + '" title="' + escapeHtml(m.name) + '">' + escapeHtml(initials(m.name)) + '</span>';
      }).join('');
      return (
        '<tr>' +
          '<td class="table-title-cell" data-open-task="' + t.id + '">' + escapeHtml(t.title) + '</td>' +
          '<td>' +
            '<select class="select-pill" data-table-status="' + t.id + '">' +
              '<option value="todo"' + (t.status === 'todo' ? ' selected' : '') + '>To Do</option>' +
              '<option value="inprogress"' + (t.status === 'inprogress' ? ' selected' : '') + '>In Progress</option>' +
              '<option value="completed"' + (t.status === 'completed' ? ' selected' : '') + '>Completed</option>' +
            '</select>' +
          '</td>' +
          '<td><span class="priority-badge ' + t.priority + '">' + escapeHtml(t.priority) + '</span></td>' +
          '<td>' + escapeHtml(t.category) + '</td>' +
          '<td><div class="avatar-stack">' + avatars + '</div></td>' +
          '<td>' + t.progress + '%</td>' +
          '<td>' + escapeHtml(formatDate(t.dueDate)) + '</td>' +
        '</tr>'
      );
    }).join('');

    $('workspace').innerHTML =
      '<div class="table-shell">' +
        '<table class="task-table">' +
          '<thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Project</th><th>Assignees</th><th>Progress</th><th>Due Date</th></tr></thead>' +
          '<tbody>' + (rows || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:32px;">No tasks match current filters.</td></tr>') + '</tbody>' +
        '</table>' +
      '</div>';

    $('workspace').querySelectorAll('[data-open-task]').forEach(function (el) {
      el.addEventListener('click', function () { openDetailModal(el.getAttribute('data-open-task')); });
    });
    $('workspace').querySelectorAll('[data-table-status]').forEach(function (sel) {
      sel.addEventListener('change', function () { moveTaskStatus(sel.getAttribute('data-table-status'), sel.value); });
    });
  }

  // CALENDAR VIEW
  function renderCalendar() {
    var year = ui.calYear;
    var month = ui.calMonth;
    var monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var prevDays = new Date(year, month, 0).getDate();
    var filtered = getFilteredTasks();
    var dows = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

    var cells = '';
    for (var i = 0; i < firstDay; i++) {
      cells += '<div class="cal-cell muted"><span class="cal-day-num">' + (prevDays - firstDay + 1 + i) + '</span></div>';
    }
    var todayStr = '2026-12-06';
    for (var day = 1; day <= daysInMonth; day++) {
      var iso = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      var dayTasks = filtered.filter(function (t) { return t.dueDate === iso; });
      var chips = dayTasks.map(function (t) {
        return '<div class="cal-task-chip ' + t.priority + '" data-cal-task="' + t.id + '">' + escapeHtml(t.title) + '</div>';
      }).join('');
      cells += '<div class="cal-cell' + (iso === todayStr ? ' today' : '') + '"><span class="cal-day-num">' + day + '</span>' + chips + '</div>';
    }

    $('workspace').innerHTML =
      '<div class="calendar-shell">' +
        '<div class="cal-header">' +
          '<h2>' + monthNames[month] + ' ' + year + '</h2>' +
          '<div class="cal-nav">' +
            '<button class="mini-btn ghost" id="calPrevBtn">← Prev</button>' +
            '<button class="mini-btn ghost" id="calNextBtn">Next →</button>' +
          '</div>' +
        '</div>' +
        '<div class="cal-grid">' +
          dows.map(function (d) { return '<div class="cal-dow">' + d + '</div>'; }).join('') +
          cells +
        '</div>' +
      '</div>';

    $('calPrevBtn').addEventListener('click', function () {
      ui.calMonth--;
      if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear--; }
      renderCalendar();
    });
    $('calNextBtn').addEventListener('click', function () {
      ui.calMonth++;
      if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear++; }
      renderCalendar();
    });
    $('workspace').querySelectorAll('[data-cal-task]').forEach(function (el) {
      el.addEventListener('click', function () { openDetailModal(el.getAttribute('data-cal-task')); });
    });
  }

  // ANALYTICS DASHBOARD (panel 2)
  function renderAnalytics() {
    var total = state.tasks.length;
    var completed = state.tasks.filter(function (t) { return t.status === 'completed'; }).length;
    var inprogress = state.tasks.filter(function (t) { return t.status === 'inprogress'; }).length;
    var todo = state.tasks.filter(function (t) { return t.status === 'todo'; }).length;
    var incomplete = total - completed;
    var overdue = state.tasks.filter(function (t) { return t.status !== 'completed' && t.dueDate && t.dueDate < '2026-12-06'; }).length;
    var compPct = total ? Math.round((completed / total) * 100) : 0;

    // Incomplete by category
    var categories = ['Product', 'Design', 'Marketing', 'Engineering'];
    var catCounts = categories.map(function (c) {
      return {
        label: c,
        count: state.tasks.filter(function (t) { return t.category === c && t.status !== 'completed'; }).length
      };
    });
    var maxCat = Math.max.apply(null, catCounts.map(function (x) { return x.count; }).concat([1]));

    // Donut geometry (r=64, circumference=402.12)
    var C = 2 * Math.PI * 64;
    var segComp = total ? (completed / total) * C : 0;
    var segProg = total ? (inprogress / total) * C : 0;
    var segTodo = total ? (todo / total) * C : 0;

    // Upcoming tasks by assignee
    var assigneeStats = state.members.slice(0, 5).map(function (m) {
      var cnt = state.tasks.filter(function (t) { return t.status !== 'completed' && t.assignees.indexOf(m.id) !== -1; }).length;
      return { member: m, count: cnt };
    });
    var maxAssignee = Math.max.apply(null, assigneeStats.map(function (a) { return a.count; }).concat([1]));

    var html =
      '<div class="analytics-grid">' +
        '<div class="kpi-row">' +
          '<div class="kpi-card"><span class="kpi-label">Completed Tasks</span><div class="kpi-val-row"><span class="kpi-value">' + completed + '</span><span class="kpi-pill">' + compPct + '% done</span></div></div>' +
          '<div class="kpi-card"><span class="kpi-label">Incomplete Tasks</span><div class="kpi-val-row"><span class="kpi-value">' + incomplete + '</span><span class="kpi-pill">' + inprogress + ' active</span></div></div>' +
          '<div class="kpi-card"><span class="kpi-label">Overdue Tasks</span><div class="kpi-val-row"><span class="kpi-value">' + overdue + '</span><span class="kpi-pill">On track</span></div></div>' +
          '<div class="kpi-card"><span class="kpi-label">Total Tasks</span><div class="kpi-val-row"><span class="kpi-value">' + total + '</span><span class="kpi-pill">Live sync</span></div></div>' +
        '</div>' +

        '<div class="charts-row">' +
          '<div class="chart-card">' +
            '<div class="chart-head"><h3>Incomplete tasks by section</h3><span class="chart-sub">Active workload</span></div>' +
            '<div class="bar-chart-wrap">' +
              catCounts.map(function (c) {
                var h = Math.max(8, Math.round((c.count / maxCat) * 145));
                return '<div class="vbar-col"><span class="vbar-val">' + c.count + '</span><div class="vbar" style="height:' + h + 'px"></div><span class="vbar-lbl">' + c.label + '</span></div>';
              }).join('') +
            '</div>' +
          '</div>' +

          '<div class="chart-card">' +
            '<div class="chart-head"><h3>All tasks by completion status</h3><span class="chart-sub">Distribution</span></div>' +
            '<div class="donut-layout">' +
              '<div class="donut-svg-wrap">' +
                '<svg viewBox="0 0 160 160" width="168" height="168">' +
                  '<circle cx="80" cy="80" r="64" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="18"/>' +
                  '<circle cx="80" cy="80" r="64" fill="none" stroke="#a855f7" stroke-width="18" stroke-dasharray="' + segComp + ' ' + C + '" stroke-dashoffset="0" transform="rotate(-90 80 80)"/>' +
                  '<circle cx="80" cy="80" r="64" fill="none" stroke="#ec4899" stroke-width="18" stroke-dasharray="' + segProg + ' ' + C + '" stroke-dashoffset="' + (-segComp) + '" transform="rotate(-90 80 80)"/>' +
                  '<circle cx="80" cy="80" r="64" fill="none" stroke="#6366f1" stroke-width="18" stroke-dasharray="' + segTodo + ' ' + C + '" stroke-dashoffset="' + (-(segComp + segProg)) + '" transform="rotate(-90 80 80)"/>' +
                '</svg>' +
                '<div class="donut-center"><span class="donut-total">' + total + '</span><span class="donut-sub">Total</span></div>' +
              '</div>' +
              '<div class="donut-legend">' +
                '<div class="legend-item"><span class="legend-left"><span class="legend-swatch" style="background:#a855f7"></span>Completed</span><strong>' + completed + '</strong></div>' +
                '<div class="legend-item"><span class="legend-left"><span class="legend-swatch" style="background:#ec4899"></span>In Progress</span><strong>' + inprogress + '</strong></div>' +
                '<div class="legend-item"><span class="legend-left"><span class="legend-swatch" style="background:#6366f1"></span>To Do</span><strong>' + todo + '</strong></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="charts-row">' +
          '<div class="chart-card">' +
            '<div class="chart-head"><h3>Upcoming tasks by assignee</h3><span class="chart-sub">Open items</span></div>' +
            '<div class="assignee-bars">' +
              assigneeStats.map(function (item) {
                var pct = Math.round((item.count / maxAssignee) * 100);
                return (
                  '<div class="hbar-item">' +
                    '<div class="hbar-top"><span>' + escapeHtml(item.member.name) + '</span><strong>' + item.count + ' tasks</strong></div>' +
                    '<div class="hbar-track"><div class="hbar-fill" style="width:' + pct + '%;background:' + item.member.color + '"></div></div>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
          '</div>' +

          '<div class="chart-card">' +
            '<div class="chart-head"><h3>Task completion over time</h3><span class="chart-sub">Weekly velocity</span></div>' +
            '<svg class="area-svg" viewBox="0 0 420 170" preserveAspectRatio="none">' +
              '<defs>' +
                '<linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">' +
                  '<stop offset="0%" stop-color="#c084fc" stop-opacity="0.65"/>' +
                  '<stop offset="100%" stop-color="#c084fc" stop-opacity="0.02"/>' +
                '</linearGradient>' +
              '</defs>' +
              '<path d="M0,145 C55,130 90,95 140,105 C195,115 235,62 290,74 C345,86 380,35 420,28 L420,170 L0,170 Z" fill="url(#areaGrad)"/>' +
              '<path d="M0,145 C55,130 90,95 140,105 C195,115 235,62 290,74 C345,86 380,35 420,28" fill="none" stroke="#d8b4fe" stroke-width="3" stroke-linecap="round"/>' +
            '</svg>' +
          '</div>' +
        '</div>' +
      '</div>';

    $('workspace').innerHTML = html;
  }

  // TEAM MANAGEMENT (panel 4)
  function renderTeam() {
    var q = ui.teamSearch.trim().toLowerCase();
    var filteredMembers = state.members.filter(function (m) {
      if (ui.teamDept !== 'all' && m.dept !== ui.teamDept) return false;
      if (q && (m.name + ' ' + m.role + ' ' + m.dept).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var totalTasks = state.tasks.length;
    var completed = state.tasks.filter(function (t) { return t.status === 'completed'; }).length;
    var inprogress = state.tasks.filter(function (t) { return t.status === 'inprogress'; }).length;
    var highCount = state.tasks.filter(function (t) { return t.priority === 'high'; }).length;
    var avgProgress = totalTasks ? Math.round(state.tasks.reduce(function (s, t) { return s + t.progress; }, 0) / totalTasks) : 80;

    var C = 2 * Math.PI * 66;
    var offset = C * (1 - avgProgress / 100);

    var cardsHtml = filteredMembers.map(function (m) {
      var assigned = state.tasks.filter(function (t) { return t.assignees.indexOf(m.id) !== -1; });
      var done = assigned.filter(function (t) { return t.status === 'completed'; }).length;
      return (
        '<div class="member-card">' +
          '<div class="member-avatar-lg" style="background:' + m.color + '">' +
            escapeHtml(initials(m.name)) +
            '<span class="status-dot ' + m.status + '"></span>' +
          '</div>' +
          '<h4 class="member-name">' + escapeHtml(m.name) + '</h4>' +
          '<div class="member-role">' + escapeHtml(m.role) + '</div>' +
          '<span class="member-dept">' + escapeHtml(m.dept) + '</span>' +
          '<div class="member-stats-row">' +
            '<div><strong>' + assigned.length + '</strong>Tasks</div>' +
            '<div><strong>' + done + '</strong>Done</div>' +
          '</div>' +
          '<button class="mini-btn ghost" data-filter-member="' + m.id + '">View Tasks</button>' +
        '</div>'
      );
    }).join('');

    $('workspace').innerHTML =
      '<div class="team-layout">' +
        '<div class="team-main">' +
          '<div class="team-header">' +
            '<h2 class="team-count-title">' + filteredMembers.length + ' People</h2>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<input type="search" id="teamSearchInput" class="select-pill" placeholder="Search team..." value="' + escapeHtml(ui.teamSearch) + '">' +
              '<select id="teamDeptSelect" class="select-pill">' +
                '<option value="all"' + (ui.teamDept === 'all' ? ' selected' : '') + '>All Departments</option>' +
                '<option value="Engineering"' + (ui.teamDept === 'Engineering' ? ' selected' : '') + '>Engineering</option>' +
                '<option value="Design"' + (ui.teamDept === 'Design' ? ' selected' : '') + '>Design</option>' +
                '<option value="Marketing"' + (ui.teamDept === 'Marketing' ? ' selected' : '') + '>Marketing</option>' +
                '<option value="Product"' + (ui.teamDept === 'Product' ? ' selected' : '') + '>Product</option>' +
              '</select>' +
              '<button class="primary-btn small" id="inviteMemberBtn">+ Invite Member</button>' +
            '</div>' +
          '</div>' +
          '<div class="team-cards-grid">' + cardsHtml + '</div>' +
        '</div>' +

        '<aside class="team-side">' +
          '<div class="stats-ring-card">' +
            '<h3>Statistics</h3>' +
            '<div class="ring-wrap">' +
              '<svg viewBox="0 0 160 160" width="166" height="166">' +
                '<defs>' +
                  '<linearGradient id="teamRingGrad" x1="0" y1="0" x2="1" y2="1">' +
                    '<stop offset="0%" stop-color="#a855f7"/>' +
                    '<stop offset="50%" stop-color="#22d3ee"/>' +
                    '<stop offset="100%" stop-color="#4ade80"/>' +
                  '</linearGradient>' +
                '</defs>' +
                '<circle cx="80" cy="80" r="66" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="14"/>' +
                '<circle cx="80" cy="80" r="66" fill="none" stroke="url(#teamRingGrad)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + offset + '" transform="rotate(-90 80 80)"/>' +
              '</svg>' +
              '<div class="ring-center"><strong>' + avgProgress + '%</strong><span>Avg Velocity</span></div>' +
            '</div>' +
          '</div>' +

          '<div class="projects-summary-card">' +
            '<h3>Projects</h3>' +
            '<div class="proj-grid-2x2">' +
              '<div class="proj-tile"><span>Total</span><strong>' + totalTasks + '</strong></div>' +
              '<div class="proj-tile green"><span>Completed</span><strong>' + completed + '</strong></div>' +
              '<div class="proj-tile amber"><span>In Progress</span><strong>' + inprogress + '</strong></div>' +
              '<div class="proj-tile pink"><span>High Priority</span><strong>' + highCount + '</strong></div>' +
            '</div>' +
          '</div>' +
        '</aside>' +
      '</div>';

    $('teamSearchInput').addEventListener('input', function (e) {
      ui.teamSearch = e.target.value;
      renderTeam();
    });
    $('teamDeptSelect').addEventListener('change', function (e) {
      ui.teamDept = e.target.value;
      renderTeam();
    });
    $('inviteMemberBtn').addEventListener('click', function () {
      $('memberModalBackdrop').hidden = false;
      $('memberNameInput').focus();
    });
    $('workspace').querySelectorAll('[data-filter-member]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.assigneeFilter = btn.getAttribute('data-filter-member');
        ui.nav = 'tasks';
        ui.taskView = 'kanban';
        syncNavActive();
        renderAll();
        var m = getMember(ui.assigneeFilter);
        showToast('Filtered board by ' + m.name + ' (clear search/reset or click Tasks)');
      });
    });
  }

  // ADD / EDIT TASK MODAL (panel 3)
  function populateAssigneeSelect() {
    $('taskAssigneeInput').innerHTML = state.members.map(function (m) {
      return '<option value="' + m.id + '">' + escapeHtml(m.name) + '</option>';
    }).join('');
  }

  function openTaskModal(editTaskId, defaultStatus) {
    populateAssigneeSelect();
    var form = $('taskForm');
    form.reset();

    if (editTaskId) {
      var t = state.tasks.find(function (x) { return x.id === editTaskId; });
      if (!t) return;
      $('taskIdInput').value = t.id;
      $('taskModalTitle').textContent = 'Edit task';
      $('taskModalSub').textContent = 'Update task details in real time';
      $('submitTaskBtn').textContent = 'Save changes';
      $('taskTitleInput').value = t.title;
      $('taskDetailsInput').value = t.details;
      $('taskAssigneeInput').value = t.assignees[0] || state.members[0].id;
      $('taskPriorityInput').value = t.priority;
      $('taskDueInput').value = t.dueDate;
      $('taskCategoryInput').value = t.category;
      $('taskStatusInput').value = t.status;
      $('taskBrandInput').value = t.brand;
      $('taskProgressInput').value = t.progress;
    } else {
      $('taskIdInput').value = '';
      $('taskModalTitle').textContent = 'Add new task';
      $('taskModalSub').textContent = 'Quickly add a new task';
      $('submitTaskBtn').textContent = 'Add task';
      $('taskDueInput').value = '2026-12-16';
      $('taskStatusInput').value = defaultStatus || 'todo';
      $('taskProgressInput').value = defaultStatus === 'completed' ? 100 : (defaultStatus === 'inprogress' ? 30 : 0);
    }
    updateCharCounter();
    $('progressPreview').textContent = $('taskProgressInput').value + '%';
    $('taskModalBackdrop').hidden = false;
    $('taskTitleInput').focus();
  }

  function closeTaskModal() {
    $('taskModalBackdrop').hidden = true;
  }

  function updateCharCounter() {
    var len = $('taskDetailsInput').value.length;
    $('charCounter').textContent = len + '/275 characters';
  }

  // DETAIL MODAL
  function openDetailModal(taskId) {
    var t = state.tasks.find(function (x) { return x.id === taskId; });
    if (!t) return;
    ui.detailTaskId = taskId;
    var brand = BRANDS[t.brand] || BRANDS.figma;

    $('detailBrandBadge').innerHTML =
      '<div class="brand-pill"><span class="brand-dot-icon" style="background:' + brand.bg + '">' + escapeHtml(brand.glyph) + '</span><span>' + escapeHtml(brand.name) + '</span></div>';
    $('detailTitle').textContent = t.title;
    $('detailDesc').textContent = t.details || 'No additional details provided.';
    $('detailStatusSelect').innerHTML =
      '<option value="todo"' + (t.status === 'todo' ? ' selected' : '') + '>To Do</option>' +
      '<option value="inprogress"' + (t.status === 'inprogress' ? ' selected' : '') + '>In Progress</option>' +
      '<option value="completed"' + (t.status === 'completed' ? ' selected' : '') + '>Completed</option>';
    $('detailPriorityBadge').innerHTML = '<span class="priority-badge ' + t.priority + '">' + escapeHtml(t.priority) + '</span>';
    $('detailDueDate').textContent = formatDate(t.dueDate);
    $('detailCategory').textContent = t.category;
    $('detailProgressSlider').value = t.progress;
    $('detailProgressVal').textContent = t.progress + '%';

    var comments = t.comments || [];
    $('detailCommentCount').textContent = comments.length;
    $('detailCommentList').innerHTML = comments.length ? comments.map(function (c) {
      return '<div class="comment-item"><div class="comment-meta"><strong>' + escapeHtml(c.author) + '</strong><span>' + escapeHtml(c.time) + '</span></div><div>' + escapeHtml(c.text) + '</div></div>';
    }).join('') : '<div style="font-size:12px;color:var(--text-muted);">No comments yet. Start a live thread below.</div>';

    $('detailModalBackdrop').hidden = false;
  }

  function closeDetailModal() {
    ui.detailTaskId = null;
    $('detailModalBackdrop').hidden = true;
  }

  // ACTIVITY DRAWER
  function renderActivityDrawer() {
    $('activityList').innerHTML = state.activity.map(function (a) {
      return '<div class="activity-item">' + escapeHtml(a.text) + '<span class="activity-time">' + escapeHtml(a.time) + '</span></div>';
    }).join('');
  }

  // SIMULATED LIVE COLLABORATOR PRESENCE
  function runSimulatedPulse() {
    if (!state.tasks.length) return;
    var m = state.members[Math.floor(Math.random() * Math.min(4, state.members.length))];
    var t = state.tasks[Math.floor(Math.random() * state.tasks.length)];
    var actionRoll = Math.random();
    var msg = '';

    if (actionRoll < 0.45 && t.status !== 'completed') {
      var nextProg = Math.min(100, t.progress + 15);
      t.progress = nextProg;
      if (nextProg === 100) t.status = 'completed';
      else if (t.status === 'todo') t.status = 'inprogress';
      msg = m.name + ' updated "' + t.title + '" progress to ' + nextProg + '%';
    } else if (actionRoll < 0.75) {
      var snippets = ['Looks solid! Ready for QA.', 'Synced latest Figma specs.', 'Updated timeline notes.', 'Pinged team for quick review.'];
      t.comments = t.comments || [];
      t.comments.push({
        author: m.name,
        text: snippets[Math.floor(Math.random() * snippets.length)],
        time: nowTimeStr()
      });
      msg = m.name + ' commented on "' + t.title + '"';
    } else {
      var order = ['todo', 'inprogress', 'completed'];
      var nextStatus = order[(order.indexOf(t.status) + 1) % order.length];
      t.status = nextStatus;
      if (nextStatus === 'completed') t.progress = 100;
      var names = { todo: 'To Do', inprogress: 'In Progress', completed: 'Completed' };
      msg = m.name + ' moved "' + t.title + '" to ' + names[nextStatus];
    }

    spawnLiveCursor(m);
    logActivity(msg, true);
    persistAndBroadcast(msg, t.id);
    renderAll(t.id);
  }

  function spawnLiveCursor(member) {
    var layer = $('liveCursorLayer');
    var cursor = document.createElement('div');
    cursor.className = 'sim-cursor';
    var startX = 120 + Math.random() * 480;
    var startY = 120 + Math.random() * 320;
    cursor.style.transform = 'translate(' + startX + 'px,' + startY + 'px)';
    cursor.innerHTML =
      '<svg width="18" height="22" viewBox="0 0 24 28"><path d="M4 2L4 22L9.5 17L13 24.5L16 23L12.5 15.5L19.5 15Z" fill="#ec4899" stroke="#fff" stroke-width="1.4"/></svg>' +
      '<span class="sim-cursor-tag" style="background:' + member.color + '">' + escapeHtml(member.name.split(' ')[0]) + '</span>';
    layer.appendChild(cursor);

    requestAnimationFrame(function () {
      var endX = 160 + Math.random() * 520;
      var endY = 140 + Math.random() * 300;
      cursor.style.transform = 'translate(' + endX + 'px,' + endY + 'px)';
    });

    setTimeout(function () {
      cursor.style.opacity = '0';
      setTimeout(function () {
        if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
      }, 400);
    }, 2200);
  }

  function syncNavActive() {
    document.querySelectorAll('.nav-item[data-nav]').forEach(function (btn) {
      var target = btn.getAttribute('data-nav');
      var active = (target === 'calendar' && ui.nav === 'tasks' && ui.taskView === 'calendar') ||
                   (target !== 'calendar' && target === ui.nav && !(ui.nav === 'tasks' && ui.taskView === 'calendar'));
      btn.classList.toggle('active', active);
    });
    document.querySelectorAll('.view-tab').forEach(function (tab) {
      var active = tab.getAttribute('data-taskview') === ui.taskView;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  // WIRE GLOBAL EVENTS
  function bindEvents() {
    document.querySelectorAll('.nav-item[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-nav');
        ui.assigneeFilter = 'all';
        if (target === 'calendar') {
          ui.nav = 'tasks';
          ui.taskView = 'calendar';
        } else {
          ui.nav = target;
          if (target === 'tasks' && ui.taskView === 'calendar') ui.taskView = 'kanban';
        }
        $('sidebar').classList.remove('open');
        syncNavActive();
        renderAll();
      });
    });

    document.querySelectorAll('.view-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        ui.taskView = tab.getAttribute('data-taskview');
        syncNavActive();
        renderAll();
      });
    });

    document.querySelectorAll('#sidebarLabels .label-filter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-priority');
        ui.priority = (ui.priority === p) ? 'all' : p;
        document.querySelectorAll('#sidebarLabels .label-filter').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-priority') === ui.priority);
        });
        ui.nav = 'tasks';
        syncNavActive();
        renderAll();
      });
    });

    $('searchInput').addEventListener('input', function (e) {
      ui.search = e.target.value;
      renderAll();
    });

    $('categoryFilter').addEventListener('change', function (e) {
      ui.category = e.target.value;
      renderAll();
    });

    $('openAddTaskBtn').addEventListener('click', function () { openTaskModal(null, 'todo'); });
    $('closeTaskModalBtn').addEventListener('click', closeTaskModal);
    $('cancelTaskModalBtn').addEventListener('click', closeTaskModal);
    $('taskModalBackdrop').addEventListener('click', function (e) {
      if (e.target === $('taskModalBackdrop')) closeTaskModal();
    });

    $('taskDetailsInput').addEventListener('input', updateCharCounter);
    $('taskProgressInput').addEventListener('input', function (e) {
      $('progressPreview').textContent = e.target.value + '%';
    });

    document.querySelectorAll('.tb-btn[data-insert]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ta = $('taskDetailsInput');
        var token = btn.getAttribute('data-insert');
        var start = ta.selectionStart || 0;
        var val = ta.value;
        ta.value = (val.slice(0, start) + token + val.slice(start)).slice(0, 275);
        updateCharCounter();
        ta.focus();
      });
    });

    $('taskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = $('taskTitleInput').value.trim();
      if (!title) return;
      var editId = $('taskIdInput').value;
      var status = $('taskStatusInput').value;
      var progress = parseInt($('taskProgressInput').value, 10) || 0;
      if (status === 'completed') progress = 100;

      if (editId) {
        var existing = state.tasks.find(function (t) { return t.id === editId; });
        if (existing) {
          existing.title = title;
          existing.details = $('taskDetailsInput').value.trim();
          existing.assignees = [$('taskAssigneeInput').value];
          existing.priority = $('taskPriorityInput').value;
          existing.dueDate = $('taskDueInput').value;
          existing.category = $('taskCategoryInput').value;
          existing.status = status;
          existing.brand = $('taskBrandInput').value;
          existing.progress = progress;
          logActivity('Updated task "' + existing.title + '"', true);
          persistAndBroadcast('Updated "' + existing.title + '"', existing.id);
        }
      } else {
        var newTask = {
          id: 't_' + Date.now(),
          title: title,
          details: $('taskDetailsInput').value.trim() || 'Collaborate with team members to complete deliverables.',
          status: status,
          priority: $('taskPriorityInput').value,
          dueDate: $('taskDueInput').value,
          category: $('taskCategoryInput').value,
          brand: $('taskBrandInput').value,
          progress: progress,
          assignees: [$('taskAssigneeInput').value],
          attachments: 1,
          comments: []
        };
        state.tasks.unshift(newTask);
        logActivity('Created task "' + newTask.title + '"', true);
        persistAndBroadcast('Added "' + newTask.title + '"', newTask.id);
      }

      closeTaskModal();
      renderAll();
    });

    // Detail modal events
    $('closeDetailModalBtn').addEventListener('click', closeDetailModal);
    $('detailModalBackdrop').addEventListener('click', function (e) {
      if (e.target === $('detailModalBackdrop')) closeDetailModal();
    });
    $('detailEditBtn').addEventListener('click', function () {
      var id = ui.detailTaskId;
      closeDetailModal();
      openTaskModal(id);
    });
    $('detailDeleteBtn').addEventListener('click', function () {
      var id = ui.detailTaskId;
      var t = state.tasks.find(function (x) { return x.id === id; });
      state.tasks = state.tasks.filter(function (x) { return x.id !== id; });
      closeDetailModal();
      if (t) {
        logActivity('Deleted task "' + t.title + '"', true);
        persistAndBroadcast('Deleted "' + t.title + '"');
      }
      renderAll();
    });
    $('detailStatusSelect').addEventListener('change', function (e) {
      if (ui.detailTaskId) moveTaskStatus(ui.detailTaskId, e.target.value);
    });
    $('detailProgressSlider').addEventListener('input', function (e) {
      var val = parseInt(e.target.value, 10);
      $('detailProgressVal').textContent = val + '%';
      var t = state.tasks.find(function (x) { return x.id === ui.detailTaskId; });
      if (t) {
        t.progress = val;
        if (val === 100) t.status = 'completed';
        persistAndBroadcast('Updated "' + t.title + '" progress', t.id);
        renderAll(t.id);
      }
    });
    $('commentForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var txt = $('commentInput').value.trim();
      var t = state.tasks.find(function (x) { return x.id === ui.detailTaskId; });
      if (!txt || !t) return;
      t.comments = t.comments || [];
      t.comments.push({ author: 'You', text: txt, time: nowTimeStr() });
      $('commentInput').value = '';
      logActivity('You commented on "' + t.title + '"', false);
      persistAndBroadcast('New comment on "' + t.title + '"', t.id);
      renderAll(t.id);
    });

    // Invite Member Modal
    $('closeMemberModalBtn').addEventListener('click', function () { $('memberModalBackdrop').hidden = true; });
    $('cancelMemberModalBtn').addEventListener('click', function () { $('memberModalBackdrop').hidden = true; });
    $('memberForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('memberNameInput').value.trim();
      var role = $('memberRoleInput').value.trim();
      var dept = $('memberDeptInput').value;
      if (!name || !role) return;
      var palettes = [
        'linear-gradient(135deg,#8b5cf6,#ec4899)',
        'linear-gradient(135deg,#06b6d4,#3b82f6)',
        'linear-gradient(135deg,#10b981,#14b8a6)'
      ];
      state.members.push({
        id: 'm_' + Date.now(),
        name: name,
        role: role,
        dept: dept,
        color: palettes[state.members.length % palettes.length],
        status: 'online'
      });
      $('memberForm').reset();
      $('memberModalBackdrop').hidden = true;
      logActivity(name + ' joined the workspace', true);
      persistAndBroadcast(name + ' joined the team');
      renderAll();
    });

    // Activity Drawer
    $('openActivityBtn').addEventListener('click', function () {
      $('activityDrawer').hidden = false;
      ui.unreadActivity = false;
      $('activityUnreadDot').hidden = true;
      renderActivityDrawer();
    });
    $('closeActivityBtn').addEventListener('click', function () {
      $('activityDrawer').hidden = true;
    });

    // Sidebar Mobile Toggle
    $('sidebarOpenBtn').addEventListener('click', function () { $('sidebar').classList.add('open'); });
    $('sidebarCloseBtn').addEventListener('click', function () { $('sidebar').classList.remove('open'); });

    // Real-time simulation controls
    $('simToggle').addEventListener('change', function (e) {
      ui.simulate = e.target.checked;
      showToast(ui.simulate ? 'Simulated live teammates enabled' : 'Simulated teammates paused');
    });
    $('triggerPingBtn').addEventListener('click', runSimulatedPulse);
    $('resetBoardBtn').addEventListener('click', function () {
      state = {
        tasks: JSON.parse(JSON.stringify(DEFAULT_TASKS)),
        members: JSON.parse(JSON.stringify(DEFAULT_MEMBERS)),
        activity: JSON.parse(JSON.stringify(DEFAULT_ACTIVITY)),
        updatedAt: Date.now()
      };
      persistAndBroadcast('Workspace reset to demo data');
      renderAll();
      showToast('Workspace restored to sample data');
    });

    // Keyboard shortcut: Escape closes modals
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeTaskModal();
        closeDetailModal();
        $('memberModalBackdrop').hidden = true;
        $('activityDrawer').hidden = true;
      }
    });
  }

  // BOOT
  bindEvents();
  updatePresence();
  setInterval(updatePresence, 3000);
  setInterval(function () {
    if (ui.simulate && !document.hidden) runSimulatedPulse();
  }, 11000);
  renderAll();
})();
