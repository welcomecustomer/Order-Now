// firebase-messaging-sw.js
// لازم يكون في نفس الدوسي متاع index.html (الجذر). يستقبل النوتيفيكاسيون كي التطبيق مسكّر.
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

// نفس القيم اللي حطيتهم في firebase-sync.js
firebase.initializeApp({
  projectId: 'order-now-f9629',
  apiKey: 'AIzaSyC2wDIefhmV6um21nw5hih8CO5Sr5SaGtU',
  messagingSenderId: '703421181903',
  appId: '1:703421181903:web:354f0eb3a1e975168c2cba'
});

// الرسائل اللي فيها "notification" يعرضها Firebase وحدو كي التطبيق في الخلفية.
const messaging = firebase.messaging();

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.FCM_MSG && event.notification.data.FCM_MSG.notification && event.notification.data.FCM_MSG.notification.click_action)
    || (event.notification.data && event.notification.data.link)
    || './';
  event.waitUntil(clients.openWindow(link));
});