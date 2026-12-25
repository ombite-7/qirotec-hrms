import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface IconProps {
  size?: number;
  color?: string;
}

export const HomeIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => {
  const roofHalf = Math.round(size * 0.44);
  const roofHeight = Math.round(size * 0.36);
  const bodyWidth = Math.round(size * 0.62);
  const bodyHeight = Math.round(size * 0.42);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: roofHalf,
          borderRightWidth: roofHalf,
          borderBottomWidth: roofHeight,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
        }}
      />
      <View
        style={[
          styles.houseBody,
          {
            width: bodyWidth,
            height: bodyHeight,
            borderColor: color,
          },
        ]}
      >
        <View
          style={[
            styles.houseDoor,
            {
              width: Math.max(4, Math.round(size * 0.22)),
              height: Math.max(5, Math.round(size * 0.24)),
              borderColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
};

export const CalendarIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.calBox,
        {
          width: size * 0.84,
          height: size * 0.78,
          borderColor: color,
        },
      ]}
    >
      <View
        style={[
          styles.calTopBar,
          {
            backgroundColor: color,
            height: Math.max(2.5, size * 0.16),
          },
        ]}
      />
      <View style={styles.calDots}>
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
      </View>
    </View>
  </View>
);

export const FileTextIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.docBox,
        {
          width: size * 0.72,
          height: size * 0.86,
          borderColor: color,
        },
      ]}
    >
      <View style={[styles.docLine, { backgroundColor: color }]} />
      <View style={[styles.docLine, { backgroundColor: color }]} />
      <View style={[styles.docLineShort, { backgroundColor: color }]} />
    </View>
  </View>
);

export const CoffeeIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.centerRow, { width: size, height: size }]}>
    <View
      style={[
        styles.cupBody,
        {
          width: size * 0.62,
          height: size * 0.54,
          borderColor: color,
        },
      ]}
    />
    <View
      style={[
        styles.cupHandle,
        {
          width: size * 0.24,
          height: size * 0.3,
          borderColor: color,
        },
      ]}
    />
  </View>
);

export const BellIcon: React.FC<IconProps> = ({ size = 20, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.bellBody,
        {
          width: size * 0.62,
          height: size * 0.64,
          borderColor: color,
        },
      ]}
    />
    <View
      style={[
        styles.bellClapper,
        {
          width: size * 0.24,
          height: size * 0.14,
          backgroundColor: color,
        },
      ]}
    />
  </View>
);

export const LogInIcon: React.FC<IconProps> = ({ size = 16, color = '#FFFFFF' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.92 }]}>⇥</Text>
  </View>
);

export const LogOutIcon: React.FC<IconProps> = ({ size = 16, color = '#FFFFFF' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.92 }]}>↪</Text>
  </View>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 1.1, lineHeight: size * 1.1 }]}>
      +
    </Text>
  </View>
);

export const ChevronIcon: React.FC<IconProps & { direction: 'left' | 'right' | 'down' }> = ({
  size = 18,
  color = '#12637E',
  direction,
}) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text
      style={[
        styles.glyphText,
        { color, fontSize: direction === 'down' ? size * 0.78 : size * 1.1, lineHeight: size * 1.1 },
      ]}
    >
      {direction === 'left' ? '‹' : direction === 'right' ? '›' : '▾'}
    </Text>
  </View>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View
    style={[
      styles.center,
      styles.clockRing,
      {
        width: size * 0.86,
        height: size * 0.86,
        borderRadius: (size * 0.86) / 2,
        borderColor: color,
      },
    ]}
  >
    <View style={[styles.clockHandV, { backgroundColor: color, height: size * 0.24 }]} />
    <View style={[styles.clockHandH, { backgroundColor: color, width: size * 0.2 }]} />
  </View>
);

export const CheckSquareIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View
    style={[
      styles.center,
      styles.checkSquare,
      {
        width: size * 0.82,
        height: size * 0.82,
        borderColor: color,
      },
    ]}
  >
    <View
      style={[
        styles.checkMark,
        {
          width: size * 0.36,
          height: size * 0.2,
          borderColor: color,
        },
      ]}
    />
  </View>
);

export const BriefcaseIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.briefcaseHandle,
        {
          width: size * 0.38,
          height: size * 0.2,
          borderColor: color,
        },
      ]}
    />
    <View
      style={[
        styles.briefcaseBody,
        {
          width: size * 0.8,
          height: size * 0.54,
          borderColor: color,
        },
      ]}
    />
  </View>
);

export const AlertTriangleIcon: React.FC<IconProps> = ({ size = 20, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.95 }]}>▲</Text>
  </View>
);

export const InfoIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View
    style={[
      styles.center,
      styles.infoRing,
      {
        width: size * 0.86,
        height: size * 0.86,
        borderRadius: (size * 0.86) / 2,
        borderColor: color,
      },
    ]}
  >
    <Text style={[styles.infoGlyph, { color, fontSize: size * 0.56 }]}>i</Text>
  </View>
);

export const GiftIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.88 }]}>🎁</Text>
  </View>
);

export const AwardIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.88 }]}>★</Text>
  </View>
);

export const HeartIcon: React.FC<IconProps> = ({ size = 18, color = '#EF4444' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.88 }]}>♥</Text>
  </View>
);

export const HistoryIcon: React.FC<IconProps> = ({ size = 18, color = '#1A9DC2' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.92 }]}>↺</Text>
  </View>
);

export const LayersIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.layerTop,
        {
          width: size * 0.54,
          height: size * 0.54,
          borderColor: color,
        },
      ]}
    />
    <View
      style={[
        styles.layerBase,
        {
          width: size * 0.68,
          height: size * 0.24,
          borderColor: color,
        },
      ]}
    />
  </View>
);

export const LinkIcon: React.FC<IconProps> = ({ size = 16, color = '#2563EB' }) => (
  <View style={[styles.centerRow, { width: size, height: size }]}>
    <View
      style={[
        styles.linkLoopLeft,
        { width: size * 0.44, height: size * 0.34, borderColor: color },
      ]}
    />
    <View
      style={[
        styles.linkLoopRight,
        { width: size * 0.44, height: size * 0.34, borderColor: color },
      ]}
    />
  </View>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({ size = 14, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.9 }]}>↗</Text>
  </View>
);

export const PaperclipIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.clipOuter,
        { width: size * 0.46, height: size * 0.82, borderColor: color },
      ]}
    >
      <View
        style={[
          styles.clipInner,
          { width: size * 0.22, height: size * 0.48, borderColor: color },
        ]}
      />
    </View>
  </View>
);

export const PencilIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.92 }]}>✎</Text>
  </View>
);

export const RefreshIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.96 }]}>↻</Text>
  </View>
);

export const ImageIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View
    style={[
      styles.imgFrame,
      { width: size * 0.86, height: size * 0.72, borderColor: color },
    ]}
  >
    <View
      style={[
        styles.imgSun,
        { width: size * 0.16, height: size * 0.16, backgroundColor: color },
      ]}
    />
    <View
      style={[
        styles.imgMountain,
        { borderBottomColor: color },
      ]}
    />
  </View>
);

export const MoreGridIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.gridWrap, { width: size * 0.78, height: size * 0.78 }]}>
    <View style={[styles.gridDot, { backgroundColor: color }]} />
    <View style={[styles.gridDot, { backgroundColor: color }]} />
    <View style={[styles.gridDot, { backgroundColor: color }]} />
    <View style={[styles.gridDot, { backgroundColor: color }]} />
  </View>
);

export const MenuIcon: React.FC<IconProps> = ({ size = 20, color = '#12637E' }) => (
  <View style={[styles.menuWrap, { width: size * 0.86, height: size * 0.64 }]}>
    <View style={[styles.menuLine, { backgroundColor: color }]} />
    <View style={[styles.menuLineShort, { backgroundColor: color }]} />
    <View style={[styles.menuLine, { backgroundColor: color }]} />
  </View>
);

export const UsersIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.centerRow, { width: size, height: size }]}>
    <View style={styles.personCol}>
      <View
        style={[
          styles.personHead,
          { width: size * 0.34, height: size * 0.34, borderColor: color },
        ]}
      />
      <View
        style={[
          styles.personBody,
          { width: size * 0.56, height: size * 0.3, borderColor: color },
        ]}
      />
    </View>
    <View style={styles.personSideCol}>
      <View
        style={[
          styles.personHead,
          { width: size * 0.24, height: size * 0.24, borderColor: color },
        ]}
      />
      <View
        style={[
          styles.personBody,
          { width: size * 0.34, height: size * 0.22, borderColor: color },
        ]}
      />
    </View>
  </View>
);

export const UserCheckIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.centerRow, { width: size, height: size }]}>
    <View style={styles.personCol}>
      <View
        style={[
          styles.personHead,
          { width: size * 0.34, height: size * 0.34, borderColor: color },
        ]}
      />
      <View
        style={[
          styles.personBody,
          { width: size * 0.54, height: size * 0.28, borderColor: color },
        ]}
      />
    </View>
    <Text style={[styles.miniCheck, { color, fontSize: size * 0.48 }]}>✓</Text>
  </View>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.searchRing,
        {
          width: size * 0.62,
          height: size * 0.62,
          borderRadius: (size * 0.62) / 2,
          borderColor: color,
        },
      ]}
    />
    <View
      style={[
        styles.searchHandle,
        {
          width: size * 0.28,
          backgroundColor: color,
        },
      ]}
    />
  </View>
);

export const PhoneIcon: React.FC<IconProps> = ({ size = 15, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.88 }]}>☏</Text>
  </View>
);

export const MailIcon: React.FC<IconProps> = ({ size = 15, color = '#12637E' }) => (
  <View
    style={[
      styles.mailBox,
      { width: size * 0.86, height: size * 0.66, borderColor: color },
    ]}
  >
    <View
      style={[
        styles.mailFlap,
        {
          width: size * 0.42,
          height: size * 0.42,
          borderColor: color,
        },
      ]}
    />
  </View>
);

export const MapPinIcon: React.FC<IconProps> = ({ size = 15, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.pinHead,
        {
          width: size * 0.54,
          height: size * 0.54,
          borderRadius: (size * 0.54) / 2,
          borderColor: color,
        },
      ]}
    />
    <View style={[styles.pinTail, { borderTopColor: color }]} />
  </View>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 15, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.shieldBody,
        {
          width: size * 0.72,
          height: size * 0.8,
          borderColor: color,
        },
      ]}
    />
  </View>
);

export const UserIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.personHead,
        { width: size * 0.36, height: size * 0.36, borderColor: color },
      ]}
    />
    <View
      style={[
        styles.personBody,
        { width: size * 0.64, height: size * 0.34, borderColor: color },
      ]}
    />
  </View>
);

export const ShieldCheckIcon: React.FC<IconProps> = ({ size = 16, color = '#FFFFFF' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.shieldBody,
        styles.center,
        { width: size * 0.76, height: size * 0.84, borderColor: color },
      ]}
    >
      <Text style={[styles.shieldTick, { color, fontSize: size * 0.5 }]}>✓</Text>
    </View>
  </View>
);

export const LandmarkIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.bankRoof,
        {
          borderLeftWidth: size * 0.4,
          borderRightWidth: size * 0.4,
          borderBottomWidth: size * 0.24,
          borderBottomColor: color,
        },
      ]}
    />
    <View style={[styles.bankPillars, { width: size * 0.72 }]}>
      <View style={[styles.bankPillar, { height: size * 0.32, backgroundColor: color }]} />
      <View style={[styles.bankPillar, { height: size * 0.32, backgroundColor: color }]} />
      <View style={[styles.bankPillar, { height: size * 0.32, backgroundColor: color }]} />
    </View>
    <View style={[styles.bankBase, { width: size * 0.82, backgroundColor: color }]} />
  </View>
);

export const BuildingIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.buildingBox,
        { width: size * 0.66, height: size * 0.82, borderColor: color },
      ]}
    >
      <View style={styles.buildingGrid}>
        <View style={[styles.buildingWin, { backgroundColor: color }]} />
        <View style={[styles.buildingWin, { backgroundColor: color }]} />
        <View style={[styles.buildingWin, { backgroundColor: color }]} />
        <View style={[styles.buildingWin, { backgroundColor: color }]} />
      </View>
    </View>
  </View>
);

export const EyeIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <View
      style={[
        styles.eyeOuter,
        styles.center,
        { width: size * 0.88, height: size * 0.54, borderColor: color },
      ]}
    >
      <View
        style={[
          styles.eyePupil,
          {
            width: size * 0.24,
            height: size * 0.24,
            borderRadius: (size * 0.24) / 2,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  </View>
);

export const UploadIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.88, lineHeight: size * 0.94 }]}>
      ↑
    </Text>
    <View style={[styles.uploadTray, { width: size * 0.68, borderColor: color }]} />
  </View>
);

export const BanknoteIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View
    style={[
      styles.noteBox,
      styles.center,
      { width: size * 0.88, height: size * 0.62, borderColor: color },
    ]}
  >
    <Text style={[styles.noteGlyph, { color, fontSize: size * 0.44 }]}>₹</Text>
  </View>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 18, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.9, lineHeight: size * 0.95 }]}>
      ×
    </Text>
  </View>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View
    style={[
      styles.center,
      styles.infoRing,
      {
        width: size * 0.88,
        height: size * 0.88,
        borderRadius: (size * 0.88) / 2,
        borderColor: color,
      },
    ]}
  >
    <Text style={[styles.glyphText, { color, fontSize: size * 0.56 }]}>✓</Text>
  </View>
);

export const EditIcon: React.FC<IconProps> = PencilIcon;

export const TrashIcon: React.FC<IconProps> = ({ size = 16, color = '#DC2626' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.84, lineHeight: size * 0.9 }]}>
      🗑
    </Text>
  </View>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 16, color = '#12637E' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.86, lineHeight: size * 0.92 }]}>
      ↓
    </Text>
    <View style={[styles.uploadTray, { width: size * 0.68, borderColor: color }]} />
  </View>
);

export const SendIcon: React.FC<IconProps> = ({ size = 16, color = '#FFFFFF' }) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text style={[styles.glyphText, { color, fontSize: size * 0.88, lineHeight: size * 0.94 }]}>
      ➤
    </Text>
  </View>
);

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roof: {
    borderLeftWidth: 1.8,
    borderTopWidth: 1.8,
  },
  houseBody: {
    borderLeftWidth: 1.8,
    borderRightWidth: 1.8,
    borderBottomWidth: 1.8,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  houseDoor: {
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderTopLeftRadius: 1.5,
    borderTopRightRadius: 1.5,
  },
  calBox: {
    borderWidth: 1.7,
    borderRadius: 3.5,
    overflow: 'hidden',
    justifyContent: 'space-between',
    paddingBottom: 3,
  },
  calTopBar: {
    width: '100%',
  },
  calDots: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 2,
  },
  calDot: {
    width: 2.2,
    height: 2.2,
    borderRadius: 1.1,
  },
  docBox: {
    borderWidth: 1.7,
    borderRadius: 3,
    padding: 3,
    justifyContent: 'space-evenly',
  },
  docLine: {
    height: 1.6,
    width: '100%',
    borderRadius: 1,
  },
  docLineShort: {
    height: 1.6,
    width: '65%',
    borderRadius: 1,
  },
  cupBody: {
    borderWidth: 1.7,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  cupHandle: {
    borderWidth: 1.6,
    borderLeftWidth: 0,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    marginLeft: -1,
  },
  bellBody: {
    borderWidth: 1.7,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  bellClapper: {
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    marginTop: 1,
  },
  glyphText: {
    fontWeight: '800',
  },
  clockRing: {
    borderWidth: 1.7,
  },
  clockHandV: {
    width: 1.6,
    position: 'absolute',
    top: '22%',
  },
  clockHandH: {
    height: 1.6,
    position: 'absolute',
    left: '50%',
  },
  checkSquare: {
    borderWidth: 1.7,
    borderRadius: 4,
  },
  checkMark: {
    borderLeftWidth: 1.8,
    borderBottomWidth: 1.8,
    transform: [{ rotate: '-45deg' }, { translateY: -1 }],
  },
  briefcaseHandle: {
    borderWidth: 1.6,
    borderBottomWidth: 0,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  briefcaseBody: {
    borderWidth: 1.7,
    borderRadius: 3,
  },
  infoRing: {
    borderWidth: 1.7,
  },
  infoGlyph: {
    fontWeight: '800',
  },
  layerTop: {
    borderWidth: 1.7,
    transform: [{ rotate: '45deg' }, { scaleY: 0.6 }],
  },
  layerBase: {
    borderLeftWidth: 1.7,
    borderRightWidth: 1.7,
    borderBottomWidth: 1.7,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    marginTop: -2,
  },
  linkLoopLeft: {
    borderWidth: 1.6,
    borderRadius: 6,
    marginRight: -3,
  },
  linkLoopRight: {
    borderWidth: 1.6,
    borderRadius: 6,
    marginLeft: -3,
  },
  clipOuter: {
    borderWidth: 1.6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipInner: {
    borderWidth: 1.5,
    borderTopWidth: 0,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  imgFrame: {
    borderWidth: 1.6,
    borderRadius: 3,
    padding: 2,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  imgSun: {
    borderRadius: 4,
    alignSelf: 'flex-end',
  },
  imgMountain: {
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderBottomWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  gridDot: {
    width: '40%',
    height: '40%',
    borderRadius: 2,
  },
  menuWrap: {
    justifyContent: 'space-between',
  },
  menuLine: {
    height: 2,
    width: '100%',
    borderRadius: 2,
  },
  menuLineShort: {
    height: 2,
    width: '72%',
    borderRadius: 2,
  },
  personCol: {
    alignItems: 'center',
    gap: 1.5,
  },
  personSideCol: {
    alignItems: 'center',
    gap: 1.5,
    marginLeft: -3,
  },
  personHead: {
    borderWidth: 1.6,
    borderRadius: 99,
  },
  personBody: {
    borderWidth: 1.6,
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  miniCheck: {
    fontWeight: '900',
    marginLeft: -1,
  },
  searchRing: {
    borderWidth: 1.8,
    transform: [{ translateX: -1.5 }, { translateY: -1.5 }],
  },
  searchHandle: {
    height: 2,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }, { translateX: 4 }, { translateY: 2 }],
  },
  mailBox: {
    borderWidth: 1.5,
    borderRadius: 2.5,
    overflow: 'hidden',
    alignItems: 'center',
  },
  mailFlap: {
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    transform: [{ rotate: '45deg' }, { translateY: -3.5 }],
  },
  pinHead: {
    borderWidth: 1.6,
  },
  pinTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopWidth: 4.5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  shieldBody: {
    borderWidth: 1.6,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
  },
  shieldTick: {
    fontWeight: '900',
  },
  bankRoof: {
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginBottom: 1.5,
  },
  bankPillars: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  bankPillar: {
    width: 2,
    borderRadius: 1,
  },
  bankBase: {
    height: 2,
    borderRadius: 1,
    marginTop: 1.5,
  },
  buildingBox: {
    borderWidth: 1.6,
    borderRadius: 3,
    padding: 3,
    justifyContent: 'center',
  },
  buildingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 2,
  },
  buildingWin: {
    width: '40%',
    height: 3,
    borderRadius: 0.5,
  },
  eyeOuter: {
    borderWidth: 1.6,
    borderRadius: 10,
  },
  eyePupil: {},
  uploadTray: {
    height: 4,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
    borderBottomWidth: 1.6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: -2,
  },
  noteBox: {
    borderWidth: 1.6,
    borderRadius: 3,
  },
  noteGlyph: {
    fontWeight: '900',
  },
  themeGlyph: {
    fontWeight: '800',
  },
});

export const SunIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#F59E0B',
}) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text
      style={[
        styles.themeGlyph,
        { color, fontSize: size * 0.92, lineHeight: size * 1.05 },
      ]}
    >
      ☀
    </Text>
  </View>
);

export const MoonIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#12637E',
}) => (
  <View style={[styles.center, { width: size, height: size }]}>
    <Text
      style={[
        styles.themeGlyph,
        { color, fontSize: size * 0.9, lineHeight: size * 1.05 },
      ]}
    >
      ☾
    </Text>
  </View>
);
