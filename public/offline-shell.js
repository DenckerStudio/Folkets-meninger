/* Read recently opened saker from IndexedDB for the offline shell (no bundler). */
'use strict';

var OFFLINE_SAK_DB_NAME = 'fm-offline-saker-v1';
var OFFLINE_SAK_DB_VERSION = 1;
var OFFLINE_SAK_OBJECT_STORE = 'recent';

var ALLOWED_KEYS = { id: true, title: true, content: true, openedAt: true };

function openDb() {
  return new Promise(function (resolve, reject) {
    if (!('indexedDB' in self)) {
      reject(new Error('indexedDB_missing'));
      return;
    }
    var request = indexedDB.open(OFFLINE_SAK_DB_NAME, OFFLINE_SAK_DB_VERSION);
    request.onerror = function () {
      reject(request.error || new Error('idb_open_failed'));
    };
    request.onupgradeneeded = function () {
      var db = request.result;
      if (!db.objectStoreNames.contains(OFFLINE_SAK_OBJECT_STORE)) {
        var store = db.createObjectStore(OFFLINE_SAK_OBJECT_STORE, { keyPath: 'id' });
        store.createIndex('openedAt', 'openedAt', { unique: false });
      }
    };
    request.onsuccess = function () {
      resolve(request.result);
    };
  });
}

function isAllowedRecord(value) {
  if (!value || typeof value !== 'object') return false;
  var keys = Object.keys(value);
  for (var i = 0; i < keys.length; i += 1) {
    if (!ALLOWED_KEYS[keys[i]]) return false;
  }
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    value.title.length > 0 &&
    typeof value.content === 'string' &&
    value.content.length > 0 &&
    typeof value.openedAt === 'number'
  );
}

function readAllRecords() {
  return openDb().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(OFFLINE_SAK_OBJECT_STORE, 'readonly');
      var store = tx.objectStore(OFFLINE_SAK_OBJECT_STORE);
      var request = store.getAll();
      request.onerror = function () {
        db.close();
        reject(request.error || new Error('idb_read_failed'));
      };
      request.onsuccess = function () {
        var rows = Array.isArray(request.result) ? request.result : [];
        db.close();
        var valid = [];
        for (var i = 0; i < rows.length; i += 1) {
          if (isAllowedRecord(rows[i])) valid.push(rows[i]);
        }
        valid.sort(function (a, b) {
          return b.openedAt - a.openedAt;
        });
        resolve(valid);
      };
    });
  });
}

function sakIdFromPathname(pathname) {
  var match = String(pathname || '').match(/^\/dashboard\/sak\/([^/?#]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function formatOpenedAt(ms) {
  try {
    return new Intl.DateTimeFormat('nb', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch (e) {
    return '';
  }
}

function setText(el, text) {
  if (!el) return;
  el.textContent = text == null ? '' : String(text);
}

function showPanel(id) {
  var panels = document.querySelectorAll('[data-offline-panel]');
  for (var i = 0; i < panels.length; i += 1) {
    panels[i].hidden = panels[i].getAttribute('data-offline-panel') !== id;
  }
}

function renderList(records) {
  var list = document.getElementById('offline-sak-list');
  if (!list) return;
  list.replaceChildren();
  if (!records.length) {
    var empty = document.createElement('p');
    empty.className = 'offline-muted';
    empty.textContent =
      'Du har ingen lagrede saker ennå. Åpne en sak mens du er på nett, så kan du lese den her senere uten nett.';
    list.appendChild(empty);
    return;
  }

  var heading = document.createElement('h2');
  heading.className = 'offline-list-heading';
  heading.textContent = 'Saker du nylig åpnet';
  list.appendChild(heading);

  var ul = document.createElement('ul');
  ul.className = 'offline-sak-items';
  for (var i = 0; i < records.length; i += 1) {
    var record = records[i];
    var li = document.createElement('li');
    var link = document.createElement('a');
    link.className = 'offline-sak-link';
    link.href = '/dashboard/sak/' + encodeURIComponent(record.id);
    link.textContent = record.title;
    var meta = document.createElement('span');
    meta.className = 'offline-sak-meta';
    meta.textContent = formatOpenedAt(record.openedAt);
    li.appendChild(link);
    li.appendChild(meta);
    ul.appendChild(li);
  }
  list.appendChild(ul);
}

function renderSak(record) {
  setText(document.getElementById('offline-sak-title'), record.title);
  var body = document.getElementById('offline-sak-body');
  if (body) {
    body.textContent = record.content;
  }
  var meta = document.getElementById('offline-sak-opened');
  setText(meta, record.openedAt ? 'Lagret ' + formatOpenedAt(record.openedAt) : '');
}

function bindOfflineShell() {
  var sakId = sakIdFromPathname(window.location.pathname);
  var backBtn = document.getElementById('offline-sak-back');

  readAllRecords()
    .then(function (records) {
      if (sakId) {
        var match = null;
        for (var i = 0; i < records.length; i += 1) {
          if (records[i].id === sakId) {
            match = records[i];
            break;
          }
        }
        if (match) {
          showPanel('sak');
          renderSak(match);
          if (backBtn) {
            backBtn.hidden = false;
            backBtn.onclick = function () {
              window.location.href = '/offline.html';
            };
          }
          document.title = match.title + ' (uten nett) – Folkets Meninger';
          return;
        }
      }

      showPanel(sakId ? 'missing' : 'list');
      renderList(records);
      if (backBtn) backBtn.hidden = true;
    })
    .catch(function () {
      showPanel(sakId ? 'missing' : 'list');
      renderList([]);
    });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindOfflineShell);
} else {
  bindOfflineShell();
}