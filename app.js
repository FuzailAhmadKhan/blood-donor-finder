function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl text-sm font-semibold text-white shadow-xl ${isError ? 'bg-slate-900' : 'bg-emerald-600'}`;
  setTimeout(() => el.classList.add('hidden'), 3200);
}

function toggleChartModal(show) {
  document.getElementById('chart-modal').classList.toggle('hidden', !show);
}

function quickCity(city) {
  document.getElementById('search-city').value = city;
  document.getElementById('search-form').dispatchEvent(new Event('submit'));
}

function switchTab(tab) {
  ['search', 'register', 'sent', 'inbox'].forEach((t) => {
    document.getElementById(`view-${t}`).classList.toggle('hidden', t !== tab);
    const btn = document.getElementById(`tab-${t}`);
    btn.className = t === tab
      ? 'px-4 py-2 rounded-xl bg-white text-rose-600 shadow-sm transition'
      : 'px-4 py-2 rounded-xl text-slate-600 hover:text-slate-900 transition';
  });
  if (tab === 'search') document.getElementById('search-form').dispatchEvent(new Event('submit'));
  if (tab === 'sent') loadSentRequests();
  if (tab === 'inbox') loadDonorList();
}

function copyText(text) {
  navigator.clipboard.writeText(text);
  showToast(`Copied ${text} to clipboard!`);
}

function previewEligibility() {
  const dateVal = document.getElementById('reg-date').value;
  const box = document.getElementById('reg-eligibility-preview');
  if (!dateVal) { box.classList.add('hidden'); return; }
  const diff = Math.floor((new Date() - new Date(dateVal)) / (1000 * 60 * 60 * 24));
  box.classList.remove('hidden');
  if (diff >= 90) {
    box.className = 'rounded-xl px-4 py-3 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';
    box.textContent = `Eligible immediately (${diff} days since last donation).`;
  } else {
    box.className = 'rounded-xl px-4 py-3 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200';
    box.textContent = `In 90-day cooldown (${90 - diff} days remaining). You will be hidden from searches until eligible.`;
  }
}

function openModal(donorId, donorName, donorBlood, reqBlood) {
  document.getElementById('req-donor-id').value = donorId;
  document.getElementById('req-blood-group').value = reqBlood;
  document.getElementById('modal-donor-info').textContent = `Requesting ${donorName} (${donorBlood}) for a patient needing ${reqBlood}.`;
  document.getElementById('request-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('request-modal').classList.add('hidden');
}

// Search Donors
document.getElementById('search-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const blood = document.getElementById('search-blood').value;
  const city = document.getElementById('search-city').value;
  const res = await fetch(`/api/donors/search?blood_group=${encodeURIComponent(blood)}&city=${encodeURIComponent(city)}`);
  const data = await res.json();

  const banner = document.getElementById('compatibility-banner');
  banner.classList.remove('hidden');
  banner.innerHTML = `
    <div class="text-sm text-slate-700">
      Found <strong class="text-slate-900">${data.donors.length} eligible donor(s)</strong> in <strong>${data.city}</strong> for <strong>${data.required_blood_group}</strong>.
    </div>
    <div class="flex flex-wrap items-center gap-1.5 text-xs">
      <span class="text-slate-500 font-medium">Compatible:</span>
      ${data.compatible_groups.map(g => `<span class="px-2 py-0.5 rounded-md font-bold ${g === blood ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'}">${g}</span>`).join('')}
    </div>
  `;

  const cooldownBanner = document.getElementById('cooldown-banner');
  if (data.excluded_donors && data.excluded_donors.length > 0) {
    cooldownBanner.classList.remove('hidden');
    cooldownBanner.innerHTML = `
      <details class="text-sm text-amber-900">
        <summary class="cursor-pointer font-semibold flex items-center justify-between">
          <span>${data.excluded_donors.length} compatible donor(s) in ${data.city} hidden due to the 90-day donation cooldown</span>
          <span class="text-xs underline">View details</span>
        </summary>
        <div class="mt-3 pt-3 border-t border-amber-200/80 space-y-1.5 text-xs">
          ${data.excluded_donors.map(d => `
            <div class="flex justify-between">
              <span><strong>${d.full_name}</strong> (${d.blood_group}) — Last donated: ${d.last_donation_date}</span>
              <span class="font-bold text-amber-800">${d.days_remaining} days left</span>
            </div>
          `).join('')}
        </div>
      </details>
    `;
  } else {
    cooldownBanner.classList.add('hidden');
  }

  const container = document.getElementById('search-results');
  if (!data.donors.length) {
    container.innerHTML = `<div class="col-span-full bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 text-sm">No eligible compatible donors found in <strong>${data.city}</strong>.</div>`;
    return;
  }

  container.innerHTML = data.donors.map((d) => {
    const safeName = d.full_name.replace(/'/g, "\\'");
    return `
      <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-50 to-rose-100 border border-rose-200 text-rose-700 font-extrabold flex items-center justify-center text-base shrink-0">
              ${d.blood_group}
            </div>
            <div>
              <h3 class="font-bold text-slate-900 leading-tight">${d.full_name}</h3>
              <p class="text-xs text-slate-500 mt-0.5">${d.city}</p>
            </div>
          </div>
          <span class="text-[11px] font-bold px-2.5 py-1 rounded-full ${d.blood_group === blood ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-sky-50 text-sky-700 border border-sky-200'}">
            ${d.blood_group === blood ? 'Exact Match' : 'Compatible'}
          </span>
        </div>

        <div class="text-xs text-slate-500 bg-slate-50 rounded-xl px-3 py-2 flex items-center justify-between">
          <span>Last donated: <strong class="text-slate-700">${d.last_donation_date || 'First-time donor'}</strong></span>
          <span class="text-emerald-600 font-bold">Eligible</span>
        </div>

        <button onclick="openModal(${d.id}, '${safeName}', '${d.blood_group}', '${blood}')"
          class="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-rose-600 text-white text-xs font-bold transition">
          Send Donation Request
        </button>
      </div>
    `;
  }).join('');
});

// Register Donor
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    full_name: document.getElementById('reg-name').value,
    blood_group: document.getElementById('reg-blood').value,
    city: document.getElementById('reg-city').value,
    phone_number: document.getElementById('reg-phone').value,
    last_donation_date: document.getElementById('reg-date').value || null
  };
  const res = await fetch('/api/donors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    showToast('Donor registered successfully!');
    e.target.reset();
    document.getElementById('reg-eligibility-preview').classList.add('hidden');
  } else {
    const err = await res.json();
    showToast(err.error || 'Registration failed', true);
  }
});

// Send Request
document.getElementById('request-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    donor_id: Number(document.getElementById('req-donor-id').value),
    required_blood_group: document.getElementById('req-blood-group').value,
    requester_name: document.getElementById('req-name').value,
    requester_phone: document.getElementById('req-phone').value,
    hospital_note: document.getElementById('req-note').value
  };
  const res = await fetch('/api/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    closeModal();
    e.target.reset();
    showToast('Request sent! Phone unlocks once the donor accepts.');
  } else {
    showToast('Failed to send request', true);
  }
});

// Sent Requests
async function loadSentRequests() {
  const res = await fetch('/api/requests/sent');
  const rows = await res.json();
  const el = document.getElementById('sent-list');
  if (!rows.length) {
    el.innerHTML = `<div class="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 text-sm">No requests sent yet.</div>`;
    return;
  }
  el.innerHTML = rows.map((r) => `
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div>
        <div class="flex items-center gap-2.5">
          <span class="font-bold text-slate-900">To: ${r.donor_name} (${r.donor_blood_group})</span>
          <span class="text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
            r.status === 'ACCEPTED' ? 'bg-emerald-100 text-emerald-700' :
            r.status === 'DECLINED' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
          }">${r.status}</span>
        </div>
        <p class="text-xs text-slate-500 mt-1">Requested by <strong>${r.requester_name}</strong> for ${r.required_blood_group} • ${r.hospital_note || 'No note'}</p>
      </div>
      <div class="flex items-center gap-2">
        ${r.donor_phone ? `
          <a href="tel:${r.donor_phone}" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">Call ${r.donor_phone}</a>
          <button onclick="copyText('${r.donor_phone}')" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">Copy</button>
        ` : `
          <span class="text-xs text-slate-500 bg-slate-100 px-3.5 py-2 rounded-xl font-semibold">Phone Locked Until Accepted</span>
        `}
      </div>
    </div>
  `).join('');
}

// Donor Inbox
async function loadDonorList() {
  const res = await fetch('/api/donors');
  const donors = await res.json();
  const select = document.getElementById('inbox-donor-select');
  const prev = select.value;
  select.innerHTML = donors.map((d) => `<option value="${d.id}">${d.full_name} (${d.blood_group} — ${d.city})</option>`).join('');
  if (prev) select.value = prev;
  loadDonorInbox();
}

async function loadDonorInbox() {
  const donorId = document.getElementById('inbox-donor-select').value;
  if (!donorId) return;
  const res = await fetch(`/api/requests/inbox/${donorId}`);
  const rows = await res.json();
  const el = document.getElementById('inbox-list');
  if (!rows.length) {
    el.innerHTML = `<div class="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 text-sm">No incoming requests for this donor.</div>`;
    return;
  }
  el.innerHTML = rows.map((r) => `
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="font-bold text-slate-900">Request from ${r.requester_name} (Needs ${r.required_blood_group})</p>
        <p class="text-xs text-slate-500 mt-1">Requester Phone: <strong>${r.requester_phone}</strong> • ${r.hospital_note || 'No note'}</p>
      </div>
      <div class="flex items-center gap-2">
        ${r.status === 'PENDING' ? `
          <button onclick="respond(${r.id}, 'ACCEPTED')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">Accept & Share Phone</button>
          <button onclick="respond(${r.id}, 'DECLINED')" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold">Decline</button>
        ` : `<span class="text-xs font-bold px-3.5 py-1.5 rounded-full ${r.status === 'ACCEPTED' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${r.status}</span>`}
      </div>
    </div>
  `).join('');
}

async function respond(requestId, status) {
  const res = await fetch(`/api/requests/${requestId}/respond`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (res.ok) {
    showToast(status === 'ACCEPTED'
      ? 'Accepted! Phone number shared & 90-day cooldown started.'
      : 'Request declined.');
    loadDonorInbox();
  }
}

// Initialize on load
switchTab('search');