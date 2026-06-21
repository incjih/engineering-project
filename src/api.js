import { supabase } from './supabaseClient.js';

function mapRow(row) {
  return {
    id: row.id,
    cat: row.cat,
    title: row.title,
    address: row.address,
    district: row.district,
    description: row.description,
    status: row.status,
    votes: row.votes_count ?? row.votes ?? 0,
    date: row.created_at ? row.created_at.slice(0, 10) : row.date,
    x: row.x,
    y: row.y,
    clientActionId: row.client_action_id || null,
    isPending: false,
    voters: row.voters || []
  };
}

async function throwIfError(response, context) {
  if (response.error) {
    throw new Error(`${context}: ${response.error.message}`);
  }
  return response.data;
}

export async function fetchReports() {
  const response = await supabase
    .from('reports')
    .select('id, cat, title, address, district, description, status, votes_count, created_at, x, y, client_action_id')
    .order('created_at', { ascending: false });
  const data = await throwIfError(response, 'Failed to load reports');
  return data.map(mapRow);
}

export async function createReport(payload) {
  const row = {
    client_action_id: payload.clientActionId,
    cat: payload.cat,
    title: payload.title,
    address: payload.address,
    district: payload.district,
    description: payload.description,
    status: payload.status || 'open',
    votes_count: Math.max(1, Number(payload.votes) || 1),
    x: Number(payload.x) || 50,
    y: Number(payload.y) || 50
  };

  const insertResponse = await supabase
    .from('reports')
    .upsert(row, { onConflict: 'client_action_id', ignoreDuplicates: true });
  await throwIfError(insertResponse, 'Failed to submit report');

  const response = await supabase
    .from('reports')
    .select('id, cat, title, address, district, description, status, votes_count, created_at, x, y, client_action_id')
    .eq('client_action_id', payload.clientActionId)
    .single();
  const data = await throwIfError(response, 'Failed to fetch submitted report');
  return mapRow(data);
}

export async function voteOnReport(reportId, payload) {
  const voteRow = {
    report_id: reportId,
    fingerprint: payload.fingerprint
  };

  if (payload.action === 'remove') {
    const removeResponse = await supabase
      .from('report_votes')
      .delete()
      .eq('report_id', reportId)
      .eq('fingerprint', payload.fingerprint)
      .select('id');
    await throwIfError(removeResponse, 'Failed to remove vote');
  } else {
    const addResponse = await supabase
      .from('report_votes')
      .upsert(voteRow, { onConflict: 'report_id,fingerprint', ignoreDuplicates: true })
      .select('id');
    await throwIfError(addResponse, 'Failed to add vote');
  }

  const response = await supabase
    .from('reports')
    .select('id, cat, title, address, district, description, status, votes_count, created_at, x, y, client_action_id')
    .eq('id', reportId)
    .single();
  const data = await throwIfError(response, 'Failed to refresh vote count');
  return mapRow(data);
}

export async function syncActions(actions) {
  const processed = [];
  for (const action of actions) {
    if (!action || !action.type || !action.id) continue;
    if (action.type === 'report') {
      const report = await createReport(action.payload);
      processed.push({ type: 'report', id: action.id, report });
    } else if (action.type === 'vote') {
      const report = await voteOnReport(action.payload.reportId, {
        fingerprint: action.payload.fingerprint,
        action: action.payload.action
      });
      processed.push({ type: 'vote', id: action.id, report });
    }
  }
  return { ok: true, processed };
}
