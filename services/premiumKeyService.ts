// src/services/premiumKeyService.ts
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc,
  getDoc, 
  updateDoc,
  Timestamp
} from 'firebase/firestore';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

const firebaseConfig = {
  apiKey: "AIzaSyAF1kjETPF3VWgYGNH4xY9O87-NPw6tUTI",
  authDomain: "tb-master-video-ai.firebaseapp.com",
  projectId: "tb-master-video-ai",
  storageBucket: "tb-master-video-ai.firebasestorage.app",
  messagingSenderId: "76142769896",
  appId: "1:76142769896:web:46d477edc56d8860133b5d"
};

const app = initializeApp(firebaseConfig, 'premium-keys-app');
const db = getFirestore(app);

const PREMIUM_KEYS_COLLECTION = 'premium_keys';

async function getDeviceFingerprint(): Promise<string> {
  const fp = await FingerprintJS.load();
  const result = await fp.get();
  
  const components = result.components;
  const deviceData = {
    visitorId: result.visitorId,
    platform: navigator.platform,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: (navigator as any).deviceMemory,
    screenResolution: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    vendor: navigator.vendor,
    canvas: components.canvas?.value || '',
    webgl: components.webgl?.value || '',
  };
  
  const dataString = JSON.stringify(deviceData);
  const encoder = new TextEncoder();
  const data = encoder.encode(dataString);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  return hashHex;
}

function saveLocalPremiumData(keyId: string, expiresAt: string | null) {
  const data = {
    keyId,
    expiresAt,
    savedAt: Date.now()
  };
  
  const dataStr = JSON.stringify(data);
  localStorage.setItem('tbm_premium', btoa(dataStr));
}

function loadLocalPremiumData(): { keyId: string; expiresAt: string | null } | null {
  try {
    const encrypted = localStorage.getItem('tbm_premium');
    if (!encrypted) return null;
    
    const dataStr = atob(encrypted);
    return JSON.parse(dataStr);
  } catch {
    return null;
  }
}

export interface PremiumStatus {
  isActive: boolean;
  expiresAt: string | null;
  message: string;
}

export async function activatePremiumKey(activationCode: string): Promise<PremiumStatus> {
  try {
    const deviceHash = await getDeviceFingerprint();
    
    const keyDocRef = doc(db, PREMIUM_KEYS_COLLECTION, activationCode);
    const keyDoc = await getDoc(keyDocRef);
    
    if (!keyDoc.exists()) {
      return {
        isActive: false,
        expiresAt: null,
        message: 'Mã kích hoạt không tồn tại hoặc không hợp lệ'
      };
    }
    
    const keyData = keyDoc.data();
    
    if (keyData.isActivated && keyData.deviceHash !== deviceHash) {
      return {
        isActive: false,
        expiresAt: null,
        message: 'Mã này đã được kích hoạt trên thiết bị khác. Mỗi key chỉ dùng được cho 1 máy tính.'
      };
    }
    
    if (keyData.expiresAt && keyData.expiresAt.toDate() < new Date()) {
      return {
        isActive: false,
        expiresAt: null,
        message: 'Mã kích hoạt đã hết hạn sử dụng'
      };
    }
    
    if (!keyData.isActivated) {
      await updateDoc(keyDocRef, {
        isActivated: true,
        deviceHash: deviceHash,
        activatedAt: Timestamp.now(),
        deviceInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform,
          language: navigator.language
        },
        lastAccessedAt: Timestamp.now()
      });
    } else {
      await updateDoc(keyDocRef, {
        lastAccessedAt: Timestamp.now()
      });
    }
    
    const expiresAtStr = keyData.expiresAt ? keyData.expiresAt.toDate().toISOString() : null;
    saveLocalPremiumData(activationCode, expiresAtStr);
    
    return {
      isActive: true,
      expiresAt: expiresAtStr,
      message: 'Kích hoạt thành công! Bạn đang sử dụng phiên bản Premium.'
    };
    
  } catch (error) {
    console.error('Error activating premium key:', error);
    return {
      isActive: false,
      expiresAt: null,
      message: 'Lỗi kết nối. Vui lòng kiểm tra internet và thử lại.'
    };
  }
}

export async function verifyPremiumKey(): Promise<PremiumStatus> {
  try {
    const localData = loadLocalPremiumData();
    if (!localData) {
      return {
        isActive: false,
        expiresAt: null,
        message: 'Chưa kích hoạt'
      };
    }
    
    if (localData.expiresAt && new Date(localData.expiresAt) < new Date()) {
      localStorage.removeItem('tbm_premium');
      return {
        isActive: false,
        expiresAt: null,
        message: 'Premium đã hết hạn'
      };
    }
    
    const deviceHash = await getDeviceFingerprint();
    
    const shouldVerify = !localStorage.getItem('tbm_last_verify') || 
                        (Date.now() - parseInt(localStorage.getItem('tbm_last_verify') || '0')) > 3600000;
    
    if (shouldVerify) {
      const keyDocRef = doc(db, PREMIUM_KEYS_COLLECTION, localData.keyId);
      const keyDoc = await getDoc(keyDocRef);
      
      if (!keyDoc.exists()) {
        localStorage.removeItem('tbm_premium');
        return {
          isActive: false,
          expiresAt: null,
          message: 'Key không hợp lệ'
        };
      }
      
      const keyData = keyDoc.data();
      
      if (keyData.deviceHash !== deviceHash) {
        localStorage.removeItem('tbm_premium');
        return {
          isActive: false,
          expiresAt: null,
          message: 'Key không khớp với thiết bị này'
        };
      }
      
      localStorage.setItem('tbm_last_verify', Date.now().toString());
      
      await updateDoc(keyDocRef, {
        lastAccessedAt: Timestamp.now()
      });
    }
    
    return {
      isActive: true,
      expiresAt: localData.expiresAt,
      message: 'Premium đang hoạt động'
    };
    
  } catch (error) {
    console.error('Error verifying premium key:', error);
    
    const localData = loadLocalPremiumData();
    if (localData) {
      return {
        isActive: true,
        expiresAt: localData.expiresAt,
        message: 'Sử dụng cache (không thể xác minh online)'
      };
    }
    
    return {
      isActive: false,
      expiresAt: null,
      message: 'Lỗi xác minh'
    };
  }
}

export function deactivatePremium() {
  localStorage.removeItem('tbm_premium');
  localStorage.removeItem('tbm_last_verify');
}