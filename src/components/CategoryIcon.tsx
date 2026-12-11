import {
  Bluetooth,
  Cpu,
  HardDrive,
  Keyboard,
  Monitor,
  MonitorPlay,
  Shield,
  Usb,
  Volume2,
  Wifi,
  Wrench,
} from 'lucide-react';
import type { DriverCategory } from '@shared/types';

export function CategoryIcon({ category, size = 16 }: { category: DriverCategory; size?: number }) {
  switch (category) {
    case 'gpu':
      return <MonitorPlay size={size} />;
    case 'network':
      return <Wifi size={size} />;
    case 'audio':
      return <Volume2 size={size} />;
    case 'chipset':
      return <Cpu size={size} />;
    case 'storage':
      return <HardDrive size={size} />;
    case 'bluetooth':
      return <Bluetooth size={size} />;
    case 'usb':
      return <Usb size={size} />;
    case 'display':
      return <Monitor size={size} />;
    case 'input':
      return <Keyboard size={size} />;
    case 'firmware':
      return <Shield size={size} />;
    default:
      return <Wrench size={size} />;
  }
}
