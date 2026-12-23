import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface IconProps {
  size?: number;
  color?: string;
}

export const UserIcon: React.FC<IconProps> = ({ size = 18, color = '#6B7280' }) => {
  const head = size * 0.36;
  const bodyW = size * 0.68;
  const bodyH = size * 0.34;
  const boxStyle = { width: size, height: size };
  const headStyle = {
    width: head,
    height: head,
    borderRadius: head / 2,
    borderColor: color,
    marginBottom: size * 0.08,
  };
  const bodyStyle = {
    width: bodyW,
    height: bodyH,
    borderTopLeftRadius: bodyW / 2,
    borderTopRightRadius: bodyW / 2,
    borderColor: color,
  };
  return (
    <View style={[styles.center, boxStyle]}>
      <View style={[styles.stroke18, headStyle]} />
      <View style={[styles.stroke18NoBottom, bodyStyle]} />
    </View>
  );
};

export const LockIcon: React.FC<IconProps> = ({ size = 18, color = '#6B7280' }) => {
  const shackleW = size * 0.44;
  const shackleH = size * 0.32;
  const bodyW = size * 0.68;
  const bodyH = size * 0.46;
  const boxStyle = { width: size, height: size };
  const shackleStyle = {
    width: shackleW,
    height: shackleH,
    borderTopLeftRadius: shackleW / 2,
    borderTopRightRadius: shackleW / 2,
    borderColor: color,
    marginBottom: -1,
  };
  const bodyStyle = {
    width: bodyW,
    height: bodyH,
    borderColor: color,
  };
  const keyholeStyle = {
    width: 2.5,
    height: bodyH * 0.38,
    backgroundColor: color,
  };
  return (
    <View style={[styles.center, boxStyle]}>
      <View style={[styles.stroke18NoBottom, shackleStyle]} />
      <View style={[styles.center, styles.lockBody, bodyStyle]}>
        <View style={[styles.keyhole, keyholeStyle]} />
      </View>
    </View>
  );
};

export const EyeIcon: React.FC<IconProps> = ({ size = 16, color = '#9CA3AF' }) => {
  const outerW = size * 0.95;
  const outerH = size * 0.56;
  const pupil = size * 0.28;
  const boxStyle = { width: size, height: size };
  const outerStyle = {
    width: outerW,
    height: outerH,
    borderRadius: outerH / 2,
    borderColor: color,
  };
  const pupilStyle = {
    width: pupil,
    height: pupil,
    borderRadius: pupil / 2,
    borderColor: color,
  };
  return (
    <View style={[styles.center, boxStyle]}>
      <View style={[styles.center, styles.stroke16, outerStyle]}>
        <View style={[styles.stroke16, pupilStyle]} />
      </View>
    </View>
  );
};

export const EyeOffIcon: React.FC<IconProps> = ({ size = 16, color = '#9CA3AF' }) => {
  const boxStyle = { width: size, height: size };
  const slashStyle = {
    width: size * 0.95,
    backgroundColor: color,
    transform: [{ rotate: '-35deg' }],
  };
  return (
    <View style={[styles.center, boxStyle]}>
      <EyeIcon size={size} color={color} />
      <View style={[styles.eyeSlash, slashStyle]} />
    </View>
  );
};

export const MailIcon: React.FC<IconProps> = ({ size = 18, color = '#6B7280' }) => {
  const w = size * 0.88;
  const h = size * 0.64;
  const boxStyle = { width: size, height: size };
  const envelopeStyle = { width: w, height: h, borderColor: color };
  const flapStyle = {
    width: w * 0.72,
    height: w * 0.72,
    borderColor: color,
    transform: [{ translateY: -w * 0.46 }, { rotate: '45deg' }],
  };
  return (
    <View style={[styles.center, boxStyle]}>
      <View style={[styles.mailEnvelope, envelopeStyle]}>
        <View style={[styles.mailFlap, flapStyle]} />
      </View>
    </View>
  );
};

export const ShieldCheckIcon: React.FC<IconProps> = ({ size = 28, color = '#FFFFFF' }) => {
  const boxStyle = { width: size, height: size };
  const shieldStyle = {
    width: size * 0.76,
    height: size * 0.84,
    borderBottomLeftRadius: size * 0.38,
    borderBottomRightRadius: size * 0.38,
    borderColor: color,
  };
  const checkStyle = {
    width: size * 0.32,
    height: size * 0.18,
    borderColor: color,
    transform: [{ rotate: '-45deg' }, { translateY: -1 }],
  };
  return (
    <View style={[styles.center, boxStyle]}>
      <View style={[styles.center, styles.shieldBody, shieldStyle]}>
        <View style={[styles.checkMark, checkStyle]} />
      </View>
    </View>
  );
};

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 34, color = '#12637E' }) => {
  const circleStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderColor: color,
  };
  const checkStyle = {
    width: size * 0.42,
    height: size * 0.22,
    borderColor: color,
    transform: [{ rotate: '-45deg' }, { translateY: -1.5 }],
  };
  return (
    <View style={[styles.center, styles.stroke20, circleStyle]}>
      <View style={[styles.checkMarkBold, checkStyle]} />
    </View>
  );
};

export const KeyRoundIcon: React.FC<IconProps> = ({ size = 20, color = '#1A9DC2' }) => {
  const boxStyle = { width: size, height: size };
  const ringStyle = {
    width: size * 0.42,
    height: size * 0.42,
    borderRadius: size * 0.21,
    borderColor: color,
  };
  const shaftStyle = { width: size * 0.4, backgroundColor: color };
  const toothStyle = {
    height: size * 0.2,
    backgroundColor: color,
    marginTop: size * 0.16,
  };
  return (
    <View style={[styles.center, styles.row, boxStyle]}>
      <View style={[styles.keyRing, ringStyle]} />
      <View style={[styles.keyShaft, shaftStyle]} />
      <View style={[styles.keyTooth, toothStyle]} />
    </View>
  );
};

export const ArrowLeftIcon: React.FC<IconProps> = ({ size = 16, color = '#1A9DC2' }) => {
  const boxStyle = { width: size, height: size };
  const glyphStyle = { color, fontSize: size * 0.95, lineHeight: size * 1.05 };
  return (
    <View style={[styles.center, boxStyle]}>
      <Text style={[styles.glyphBold, glyphStyle]}>←</Text>
    </View>
  );
};

export const ChevronLeftIcon: React.FC<IconProps> = ({ size = 18, color = '#1A9DC2' }) => {
  const boxStyle = { width: size, height: size };
  const glyphStyle = { color, fontSize: size * 1.05, lineHeight: size * 1.05 };
  return (
    <View style={[styles.center, boxStyle]}>
      <Text style={[styles.glyphBold, glyphStyle]}>‹</Text>
    </View>
  );
};

export const RoleBadgeIcon: React.FC<{ role?: string; size?: number; color?: string }> = ({
  role,
  size = 16,
  color = '#12637E',
}) => {
  const normalized = String(role || '').trim().toLowerCase();
  const boxStyle = { width: size, height: size };
  if (normalized === 'admin') {
    return <ShieldCheckIcon size={size} color={color} />;
  }
  if (normalized === 'manager' || normalized === 'hr') {
    const handleStyle = {
      width: size * 0.36,
      height: size * 0.2,
      borderColor: color,
    };
    const caseStyle = {
      width: size * 0.78,
      height: size * 0.54,
      borderColor: color,
    };
    return (
      <View style={[styles.center, boxStyle]}>
        <View style={[styles.briefcaseHandle, handleStyle]} />
        <View style={[styles.briefcaseBody, caseStyle]} />
      </View>
    );
  }
  if (normalized === 'leader' || normalized === 'team_lead' || normalized === 'tech_lead') {
    const starStyle = { color, fontSize: size * 0.92, lineHeight: size };
    return (
      <View style={[styles.center, boxStyle]}>
        <Text style={[styles.glyphBold, starStyle]}>★</Text>
      </View>
    );
  }
  return <UserIcon size={size} color={color} />;
};

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  stroke16: {
    borderWidth: 1.6,
  },
  stroke18: {
    borderWidth: 1.8,
  },
  stroke18NoBottom: {
    borderWidth: 1.8,
    borderBottomWidth: 0,
  },
  stroke20: {
    borderWidth: 2,
  },
  lockBody: {
    borderRadius: 3,
    borderWidth: 1.8,
  },
  keyhole: {
    borderRadius: 1.5,
  },
  eyeSlash: {
    position: 'absolute',
    height: 1.8,
  },
  mailEnvelope: {
    borderRadius: 3,
    borderWidth: 1.7,
    overflow: 'hidden',
    alignItems: 'center',
  },
  mailFlap: {
    borderRightWidth: 1.6,
    borderBottomWidth: 1.6,
  },
  shieldBody: {
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderWidth: 2,
  },
  checkMark: {
    borderLeftWidth: 2,
    borderBottomWidth: 2,
  },
  checkMarkBold: {
    borderLeftWidth: 2.2,
    borderBottomWidth: 2.2,
  },
  keyRing: {
    borderWidth: 1.9,
  },
  keyShaft: {
    height: 2,
    marginLeft: -1,
  },
  keyTooth: {
    width: 2,
    marginLeft: -3,
  },
  glyphBold: {
    fontWeight: '800',
  },
  briefcaseHandle: {
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 1.5,
    borderBottomWidth: 0,
  },
  briefcaseBody: {
    borderRadius: 2.5,
    borderWidth: 1.6,
  },
});
