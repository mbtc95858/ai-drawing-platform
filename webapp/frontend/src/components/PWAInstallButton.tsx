import React, { useState, useEffect } from 'react';
import { Download } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // 检查是否已经安装
    const checkIfInstalled = () => {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
        setIsInstalled(true);
        return true;
      }
      return false;
    };

    if (checkIfInstalled()) {
      return;
    }

    // 监听beforeinstallprompt事件
    const handleBeforeInstallPrompt = (e: Event) => {
      console.log('beforeinstallprompt event fired');
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    // 监听appinstalled事件
    const handleAppInstalled = () => {
      console.log('PWA was installed');
      setIsInstalled(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Android Chrome特殊处理：检查是否满足安装条件
    // 检查基本PWA条件
    const hasManifest = document.querySelector('link[rel="manifest"]');
    const hasServiceWorker = 'serviceWorker' in navigator;
    const isSecure = location.protocol === 'https:' || location.hostname === 'localhost';
    
    if (hasManifest && hasServiceWorker && isSecure) {
      // 在Android上，如果没有收到beforeinstallprompt事件，
      // 可能是因为用户参与度不够或其他原因
      setTimeout(() => {
        if (!deferredPrompt && !isInstalled) {
          console.log('PWA installable but no prompt available yet');
          // 可以显示提示信息告诉用户如何手动添加
        }
      }, 2000);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [deferredPrompt, isInstalled]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      // 如果没有安装提示，显示手动安装指导
      showManualInstallGuide();
      return;
    }

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        console.log('User accepted the install prompt');
      } else {
        console.log('User dismissed the install prompt');
      }
      
      setDeferredPrompt(null);
      setIsInstallable(false);
    } catch (error) {
      console.error('Error during installation:', error);
    }
  };

  const showManualInstallGuide = () => {
    const isAndroid = /Android/i.test(navigator.userAgent);
    const isChrome = /Chrome/i.test(navigator.userAgent);
    
    let message = '要安装此应用到主屏幕：\n\n';
    
    if (isAndroid && isChrome) {
      message += '1. 点击浏览器右上角的三点菜单\n';
      message += '2. 选择"添加到主屏幕"或"安装应用"\n';
      message += '3. 确认安装\n\n';
      message += '注意：您可能需要多次访问此网站才能看到安装选项。';
    } else if (isAndroid) {
      message += '1. 使用Chrome浏览器打开此网站\n';
      message += '2. 点击浏览器菜单\n';
      message += '3. 选择"添加到主屏幕"';
    } else {
      message += '1. 点击浏览器地址栏的安装图标\n';
      message += '2. 或使用浏览器菜单中的"安装"选项';
    }
    
    alert(message);
  };

  // 如果已经安装，不显示按钮
  if (isInstalled) {
    return null;
  }

  return (
    <button
      onClick={handleInstallClick}
      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 text-sm font-medium"
      title={isInstallable ? '安装应用到主屏幕' : '查看安装指导'}
    >
      <Download size={16} />
      {isInstallable ? '安装应用' : '添加到主屏幕'}
    </button>
  );
};

export default PWAInstallButton;