// Reads the newest verification code sent to EMAIL from the local Mailpit inbox
// (Supabase local stack, http://127.0.0.1:54324). Sets output.otp.
// Local stack only: the hosted project sends real email.
var MAILPIT = typeof MAILPIT_URL !== 'undefined' ? MAILPIT_URL : 'http://127.0.0.1:54324';

var search = http.get(MAILPIT + '/api/v1/search?limit=1&query=' + encodeURIComponent('to:"' + EMAIL + '"'));
var messages = json(search.body).messages;
if (!messages || messages.length === 0) throw new Error('No email for ' + EMAIL + ' in Mailpit yet');

var message = json(http.get(MAILPIT + '/api/v1/message/' + messages[0].ID).body);
var body = (message.Text || '') + ' ' + (message.HTML || '');
var match = body.match(/>\s*(\d{6})\s*</) || body.match(/\b(\d{6})\b/);
if (!match) throw new Error('No 6-digit code in the email to ' + EMAIL);

output.otp = match[1];
