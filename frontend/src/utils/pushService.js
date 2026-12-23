import axios from 'axios';
import { logInfo } from '@/utils/logger';

const API_URL = import.meta.env.VITE_API_URL || '';

/**
 * Converts a base64 string to a Uint8Array
 */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/** ¿Admite avisos este navegador y qué ha contestado la persona? */
export function getPushStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'unsupported';
  }
  return { granted: 'granted', denied: 'denied' }[Notification.permission] || 'prompt';
}

/** Alta de este navegador en el servicio de avisos, si la tiene. */
async function currentSubscription() {
  const registration = await navigator.serviceWorker?.getRegistration();
  return (await registration?.pushManager?.getSubscription()) || null;
}

export const isSubscribedToPush = async () => Boolean(await currentSubscription());

/**
 * Registers the Service Worker and subscribes the user to Push
 */
export async function subscribeToPush() {
  try {
    if (getPushStatus() === 'unsupported') throw new Error('Push not supported in this browser');
    if (getPushStatus() === 'denied') throw new Error('Notifications are blocked by browser permission');

    // 1. Register Service Worker
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/'
    });

    // Ensure the service worker is ready before subscribing
    await navigator.serviceWorker.ready;

    // Small extra safety delay for some browsers
    await new Promise(resolve => setTimeout(resolve, 100));

    // 2. Get VAPID public key from backend
    const { data: { publicKey } } = await axios.get(`${API_URL}/api/push/key`);
    const applicationServerKey = urlBase64ToUint8Array(publicKey);
    logInfo('[PUSH_SERVICE] Converted Key Length:', applicationServerKey.length);

    // 3. Reuse existing subscription when possible (Brave/Chromium can throw
    // InvalidStateError if we try to subscribe again with an existing sub).
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey
      });
    }

    // 4. Send subscription to backend
    await axios.post(`${API_URL}/api/push/subscribe`, subscription);
  } catch (error) {
    console.error('[PUSH_SERVICE] Error subscribing:', error);
    throw error;
  }
}

/**
 * Returns user push preference from backend.
 */
export async function getPushPreferences() {
  const { data } = await axios.get(`${API_URL}/api/push/preferences`);
  return data;
}

/**
 * Updates user push preference in backend.
 */
export async function updatePushPreferences(push_disabled) {
  const { data } = await axios.patch(`${API_URL}/api/push/preferences`, { push_disabled });
  return data;
}

/**
 * Al cerrar sesión, este dispositivo deja de recibir los avisos de esa cuenta: los vería quien lo
 * use después. No falla nunca ni espera la respuesta (`keepalive`: llega aunque se cierre la página).
 */
export async function detachPush(token) {
  try {
    const subscription = await currentSubscription();
    if (!subscription || !token) return;
    fetch(`${API_URL}/api/push/unsubscribe`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(subscription),
    }).catch(() => {});
  } catch (error) {
    console.warn('[PUSH_SERVICE] Could not detach this device:', error);
  }
}

/** Clave de i18n que explica por qué no se han podido activar. */
export function pushErrorKey(error) {
  const status = getPushStatus();
  if (status === 'unsupported') return 'push_unsupported';
  if (status === 'denied') return 'push_blocked';
  if (navigator.brave && /push service error|aborterror/i.test(error?.message || '')) return 'push_brave';
  return 'push_failed';
}

export const NOTIF_VERSION = 'v2'; // Bump this to force re-subscription/re-prompt

/** Qué se contestó en este navegador: 'true', 'never' o la fecha en que se dejó para más tarde. */
export function rememberPushChoice(choice) {
  localStorage.setItem('reppy_push_asked', String(choice));
  localStorage.setItem('reppy_notif_version', NOTIF_VERSION);
  if (choice === 'true') sessionStorage.setItem('reppy_push_synced', 'true');
}
