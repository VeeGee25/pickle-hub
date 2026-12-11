// Suspends or restores an account the way the admin dashboard does: signs in as
// the seed admin and calls admin_set_user_status (local stack only).
// Env: API_URL, ANON_KEY (from `supabase status`), USER_ID, STATUS ('suspended' | 'active').
var ADMIN_EMAIL = 'admin@picklehub.test';
var ADMIN_PASSWORD = 'PickleHub123';

var login = http.post(API_URL + '/auth/v1/token?grant_type=password', {
  headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
});
if (login.status !== 200) throw new Error('Admin sign-in failed: ' + login.status + ' ' + login.body);
var token = json(login.body).access_token;

var res = http.post(API_URL + '/rest/v1/rpc/admin_set_user_status', {
  headers: { apikey: ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ _user_id: USER_ID, _status: STATUS, _reason: 'Maestro E2E suspension check' }),
});
// "already suspended/active" is fine: an earlier run may have stopped halfway.
if (res.status >= 300 && res.body.indexOf('already') === -1) {
  throw new Error('admin_set_user_status failed: ' + res.status + ' ' + res.body);
}
