// firebase-messaging-sw.js
// لازم يكون في نفس الدوسي متاع index.html (الجذر). يستقبل النوتيفيكاسيون كي التطبيق مسكّر.
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

const DB = 'https://order-now-f9629-default-rtdb.europe-west1.firebasedatabase.app';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || './';
  event.waitUntil(clients.openWindow(link));
});

firebase.initializeApp({
  projectId: 'order-now-f9629',
  apiKey: 'AIzaSyC2wDIefhmV6um21nw5hih8CO5Sr5SaGtU',
  messagingSenderId: '703421181903',
  appId: '1:703421181903:web:354f0eb3a1e975168c2cba'
});

firebase.messaging().onBackgroundMessage(async (payload) => {
  const n = payload.data || {};
  // لوجو المطعم من الداتابيز
  let logo = null;
  try {
    logo = await (await fetch(`${DB}/directory/restaurants/${encodeURIComponent(n.rid)}/logo.json`)).json();
  } catch (e) { /* نخليو الأيقونة العادية */ }
  return self.registration.showNotification(n.title || 'Order Now', {
    body: n.body || '',
    tag: n.tag,
    icon: logo || './images/icon-192.png',
    badge: './images/icon-192.png',
    data: { link: n.link }
  });
});