export type TransmitMode = 'ir' | 'wifi';

export interface NativeIrBridge {
  hasIrEmitter: () => boolean;
  transmit: (frequencyHz: number, patternJson: string) => boolean;
  getDeviceInfo?: () => string;
}

declare global {
  interface Window {
    AndroidIR?: NativeIrBridge;
  }
}

export interface IrPulseResult {
  protocol: 'sharp' | 'nec';
  frequencyHz: number;
  pattern: number[];
  hexSummary: string;
}

/**
 * Encodes a Sharp 15-bit IR command (5-bit address + 8-bit command + 2-bit exp/check)
 * into a 38kHz microsecond mark/space pulse array compatible with Android ConsumerIrManager.
 * Sharp timing: mark ~320us, '0' space ~680us, '1' space ~1680us, repeat gap ~40ms with inverted frame.
 */
export function encodeSharp15Bit(
  addressHex: string,
  commandHex: string,
  repeatCount = 1,
  frequencyHz = 38000,
): IrPulseResult {
  const addr = parseInt(addressHex.trim().replace(/^0x/i, ''), 16) & 0x1f;
  const cmd = parseInt(commandHex.trim().replace(/^0x/i, ''), 16) & 0xff;
  const repeats = Math.min(5, Math.max(1, Math.round(repeatCount)));

  const buildFrame = (invertCmd: boolean): number[] => {
    const c = invertCmd ? cmd ^ 0xff : cmd;
    const exp = invertCmd ? 0x03 : 0x02; // 2-bit expansion/check
    const pulses: number[] = [];

    // 5-bit address (LSB first)
    for (let i = 0; i < 5; i += 1) {
      pulses.push(320, (addr >> i) & 1 ? 1680 : 680);
    }
    // 8-bit command (LSB first)
    for (let i = 0; i < 8; i += 1) {
      pulses.push(320, (c >> i) & 1 ? 1680 : 680);
    }
    // 2-bit expansion/check
    for (let i = 0; i < 2; i += 1) {
      pulses.push(320, (exp >> i) & 1 ? 1680 : 680);
    }
    // Stop mark + inter-frame gap
    pulses.push(320, 40000);
    return pulses;
  };

  const pattern: number[] = [];
  for (let r = 0; r < repeats; r += 1) {
    pattern.push(...buildFrame(false), ...buildFrame(true));
  }

  return {
    protocol: 'sharp',
    frequencyHz,
    pattern,
    hexSummary: `SHARP 0x${addr.toString(16).toUpperCase().padStart(2, '0')}:0x${cmd.toString(16).toUpperCase().padStart(2, '0')}`,
  };
}

/**
 * Encodes a 32-bit NEC IR hex code (e.g. 0x40BF48B7) into a 38kHz microsecond pulse array
 * compatible with Android ConsumerIrManager.
 */
export function encodeNecHex(
  necHex: string,
  repeatCount = 1,
  frequencyHz = 38000,
): IrPulseResult {
  const code = parseInt(necHex.trim().replace(/^0x/i, ''), 16) >>> 0;
  const repeats = Math.min(5, Math.max(1, Math.round(repeatCount)));

  const pattern: number[] = [];
  // Leader burst: 9ms mark, 4.5ms space
  pattern.push(9000, 4500);
  // 32 bits MSB first
  for (let i = 31; i >= 0; i -= 1) {
    const bit = (code >>> i) & 1;
    pattern.push(560, bit ? 1690 : 560);
  }
  // Stop bit
  pattern.push(560, 40000);

  for (let r = 1; r < repeats; r += 1) {
    pattern.push(9000, 2250, 560, 96190);
  }

  return {
    protocol: 'nec',
    frequencyHz,
    pattern,
    hexSummary: `NEC 0x${code.toString(16).toUpperCase().padStart(8, '0')}`,
  };
}

export function detectNativeIrHardware(): {
  available: boolean;
  source: 'native_android' | 'browser';
} {
  if (typeof window !== 'undefined' && window.AndroidIR) {
    try {
      return {
        available: Boolean(window.AndroidIR.hasIrEmitter()),
        source: 'native_android',
      };
    } catch {
      return { available: false, source: 'native_android' };
    }
  }
  return { available: false, source: 'browser' };
}

export function transmitNativeIr(pulse: IrPulseResult): {
  sent: boolean;
  nativeHardware: boolean;
  message: string;
} {
  if (typeof window !== 'undefined' && window.AndroidIR) {
    try {
      if (!window.AndroidIR.hasIrEmitter()) {
        return {
          sent: false,
          nativeHardware: false,
          message: 'هذا الهاتف لا يحتوي على مستشعر IR مدمج — استخدم وضع الواي فاي',
        };
      }
      const ok = window.AndroidIR.transmit(
        pulse.frequencyHz,
        JSON.stringify(pulse.pattern),
      );
      return {
        sent: ok,
        nativeHardware: true,
        message: ok
          ? `تم إرسال ${pulse.hexSummary} عبر مستشعر IR`
          : 'فشل إرسال نبضة الأشعة عبر مستشعر الهاتف',
      };
    } catch {
      return {
        sent: false,
        nativeHardware: true,
        message: 'تعذّر استدعاء مستشعر IR على الجهاز',
      };
    }
  }

  return {
    sent: false,
    nativeHardware: false,
    message: `معاينة IR (${pulse.hexSummary}) — لتشغيل المستشعر الفعلي ثبّت نسخة Android APK`,
  };
}
