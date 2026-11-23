const baseUrl = process.env.API_TEST_URL || 'http://localhost:3000/api';
const suffix = Date.now();

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, options = {}) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.json !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
  });
  const payload = await response.json().catch(() => ({}));
  assert(response.ok && payload.ok, `${options.method || 'GET'} ${path} failed: ${payload.message || response.status}`);
  return payload;
}

async function login(email, password) {
  const payload = await request('/auth/login', { method: 'POST', json: { email, password } });
  return payload.token;
}

try {
  const health = await request('/health');
  assert(health.database === 'sqlite', 'Health response did not confirm SQLite.');
  const studentToken = await login('student@campusfix.test', 'Student123!');
  const adminToken = await login('admin@campusfix.test', 'Admin123!');

  const create = await request('/reports', { method: 'POST', token: studentToken, json: {
    title: `SQLite CRUD test ${suffix}`,
    description: 'Temporary report created by the API smoke test.',
    category: 'equipment',
    client_id: crypto.randomUUID(),
    latitude: 15.3608,
    longitude: 120.9639,
  } });
  const firstId = create.report.id;
  await request(`/reports/${firstId}`, { token: studentToken });
  await request(`/reports/${firstId}`, { method: 'PUT', token: studentToken, json: {
    title: `SQLite CRUD test updated ${suffix}`,
    description: 'Temporary report updated by the API smoke test.',
    category: 'equipment',
  } });

  const photoForm = new FormData();
  photoForm.append('photos', new Blob(['test image'], { type: 'image/jpeg' }), 'sqlite-smoke-test.jpg');
  const photoResponse = await fetch(`${baseUrl}/reports/${firstId}/photos`, { method: 'POST', headers: { Authorization: `Bearer ${studentToken}` }, body: photoForm });
  const photoPayload = await photoResponse.json();
  assert(photoResponse.ok && photoPayload.ok && photoPayload.report.photos.length === 1, 'Photo upload failed.');
  await request(`/reports/${firstId}`, { method: 'DELETE', token: studentToken });

  const statusCreate = await request('/reports', { method: 'POST', token: studentToken, json: {
    title: `SQLite status test ${suffix}`,
    description: 'Temporary report used to test the admin status route.',
    category: 'other',
    client_id: crypto.randomUUID(),
  } });
  const secondId = statusCreate.report.id;
  const status = await request(`/reports/${secondId}/status`, { method: 'PATCH', token: adminToken, json: { status: 'Resolved' } });
  assert(status.report.status === 'Resolved', 'Status update did not persist.');
  await request(`/reports/${secondId}`, { method: 'DELETE', token: adminToken });
  const reports = await request('/reports', { token: adminToken });
  console.log(`SQLite API CRUD passed. Health, login, create, read, update, photo upload, status update, delete, and list verified. Remaining reports: ${reports.reports.length}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
