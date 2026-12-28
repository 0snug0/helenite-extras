// The access rules of the one Firestore database this plugin makes in a Firebase project. They are the same text for
// every app: who may open an app, and which note paths it covers, are in a document only this plugin can read or write
// (`apps/<app>`), which the rules look up on every request. So one app's update never rewrites another's access, and
// taking a person off the list works at once.
//
//   apps/<app>                 people, read, write        no one online
//   apps/<app>/config/app      the app's name, settings   listed people, read only
//   apps/<app>/notes/<sha256 of the path>                 listed people, by path
//   apps/<app>/store/<sha256 of the key>                  listed people

/** The Firestore database this plugin makes, shared by the apps of one Firebase project: only one is free. */
export const DATABASE = 'helenite-apps';
/** Raised when the rules change, so an older copy of the plugin never puts older rules back. */
export const RULES_VERSION = 1;
/** Firestore refuses a document over 1 MiB; this leaves room for the other fields. */
export const MAX_TEXT = 900_000;

export const RULES = `rules_version = '2';
// Written by Helenite's Deploy plugin. A change made here is replaced at the next update.
service cloud.firestore {
  match /databases/{database}/documents {
    function access(app) {
      return get(/databases/$(database)/documents/apps/$(app)).data;
    }
    function listed(app) {
      return request.auth != null
        && request.auth.token.email is string
        && request.auth.token.email_verified == true
        && request.auth.token.firebase.sign_in_provider == 'google.com'
        && request.auth.token.email.lower() in access(app).people;
    }
    function notePath(path) {
      return path is string
        && path.size() <= 700
        && path.matches('[^/].*[.]md')
        && !path.matches('(.*/)?[.].*')
        && !path.matches('.*//.*')
        && !path.matches('(?s).*[\\\\\\\\\\r\\n].*')
        && !path.matches('.*[.]creds.*');
    }
    function steers(path) {
      return path.matches('(?i)(.*/)?(app|claude|agents|gemini|skill)[.]md');
    }
    function stamped() {
      return request.resource.data.at == request.time
        && request.resource.data.by == request.auth.token.email.lower();
    }
    function noteWrite(app, id) {
      let note = request.resource.data;
      let rule = access(app);
      return note.keys().hasOnly(['path', 'text', 'readable', 'by', 'at'])
        && notePath(note.path)
        && !steers(note.path)
        && note.path.matches(rule.write)
        && id == hashing.sha256(note.path).toHexString().lower()
        && note.readable == note.path.matches(rule.read)
        && note.text is string
        && note.text.size() <= ${MAX_TEXT}
        && stamped();
    }

    match /apps/{app}/config/app {
      allow get: if listed(app);
    }
    match /apps/{app}/notes/{id} {
      allow get: if listed(app)
        && (resource == null || (resource.data.readable == true && resource.data.path.matches(access(app).read)));
      allow list: if listed(app) && resource.data.readable == true;
      allow create, update: if listed(app) && noteWrite(app, id);
    }
    match /apps/{app}/store/{key} {
      allow read: if listed(app);
      allow create, update: if listed(app)
        && request.resource.data.keys().hasOnly(['key', 'value', 'by', 'at'])
        && request.resource.data.key is string
        && key == hashing.sha256(request.resource.data.key).toHexString().lower()
        && request.resource.data.value is string
        && request.resource.data.value.size() <= ${MAX_TEXT}
        && stamped();
      allow delete: if listed(app);
    }
  }
}
`;
