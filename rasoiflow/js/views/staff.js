import { store } from '../store.js';
import { esc, money, formatDateTime, showToast, openModal, closeModal } from '../ui-helpers.js';

export function renderStaffView(root) {
  const state = store.state;
  const cur = state.config.currency || '₹';
  const present = state.staff.filter((s) => s.checkedIn);
  const dailyPayroll = present.reduce((sum, s) => sum + Number(s.dailyRate || 0), 0);

  root.innerHTML = `
    <div class="kpi-grid mb-2">
      <div class="kpi-card"><div class="kpi-label">Total Staff</div><div class="kpi-value">${state.staff.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">On Shift Now</div><div class="kpi-value" style="color:var(--green);">${present.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Chefs Active</div><div class="kpi-value">${present.filter((s) => s.role === 'Chef').length}</div></div>
      <div class="kpi-card"><div class="kpi-label">Est. Today's Wage</div><div class="kpi-value">${money(dailyPayroll, cur)}</div></div>
    </div>

    <div class="card mt-3">
      <div class="card-header">
        <h2 class="card-title">Team Roster & Attendance</h2>
        <button class="btn btn-primary btn-sm" id="add-staff-btn">+ Add Staff</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Shift</th>
              <th>Status</th>
              <th>Last Check-In</th>
              <th class="num">Daily Rate</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${state.staff.map((s) => `
              <tr>
                <td>
                  <strong>${esc(s.name)}</strong>
                  <div class="text-xs muted">${esc(s.phone || s.email || '')}</div>
                </td>
                <td><span class="badge badge-neutral">${esc(s.role)}</span></td>
                <td>${esc(s.shift)}</td>
                <td><span class="badge ${s.checkedIn ? 'badge-green' : 'badge-amber'}">${s.checkedIn ? 'On Shift' : 'Off Duty'}</span></td>
                <td class="text-xs muted">${esc(formatDateTime(s.lastCheckIn))}</td>
                <td class="num">${s.dailyRate ? money(s.dailyRate, cur) : '—'}</td>
                <td>
                  <button class="btn ${s.checkedIn ? 'btn-secondary' : 'btn-success'} btn-sm" data-toggle-att="${esc(s.id)}">
                    ${s.checkedIn ? 'Check Out' : 'Check In'}
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-toggle-att]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.toggleAttendance(btn.dataset.toggleAtt);
      showToast('Attendance updated & synced.', 'success');
    });
  });

  root.querySelector('#add-staff-btn').addEventListener('click', () => {
    openModal({
      title: 'Add Staff Member',
      bodyHtml: `
        <div class="form-grid">
          <div class="field full"><label class="field-label">Full Name</label><input class="input" id="st-name" placeholder="e.g. Rahul Verma"></div>
          <div class="field"><label class="field-label">Role</label>
            <select class="select" id="st-role"><option>Waiter</option><option>Chef</option><option>Cashier</option><option>Manager</option><option>Owner</option></select>
          </div>
          <div class="field"><label class="field-label">Shift</label>
            <select class="select" id="st-shift"><option>Full Day</option><option>Morning (10–6)</option><option>Evening (4–12)</option></select>
          </div>
          <div class="field"><label class="field-label">Phone</label><input class="input" id="st-phone" placeholder="+91 98xxx xxxxx"></div>
          <div class="field"><label class="field-label">Daily Rate (${esc(cur)})</label><input class="input" id="st-rate" type="number" value="700"></div>
        </div>
      `,
      footHtml: `<button class="btn btn-primary" id="save-st-btn">Add Member</button>`,
      onMount(dlg) {
        dlg.querySelector('#save-st-btn').addEventListener('click', () => {
          const name = dlg.querySelector('#st-name').value.trim();
          if (!name) return showToast('Enter a name.', 'warn');
          store.saveStaff({
            name,
            role: dlg.querySelector('#st-role').value,
            shift: dlg.querySelector('#st-shift').value,
            phone: dlg.querySelector('#st-phone').value.trim(),
            email: '',
            dailyRate: Number(dlg.querySelector('#st-rate').value) || 0,
            checkedIn: false,
            lastCheckIn: ''
          });
          closeModal();
          showToast(`${name} added to roster.`, 'success');
        });
      }
    });
  });
}
