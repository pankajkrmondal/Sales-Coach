import { theme } from 'antd';

/**
 * Ant Design is kept only for pop-ups (Modal, confirm, message). These tokens make them
 * read as the boards' floating panels; the screens themselves use tq.css.
 */
export const C = {
  primary: '#4F2FB8',
  primaryDark: '#3D22A3',
  ink: '#120E35',
  muted: '#5B5773',
  border: '#E5E1F3',
  borderStrong: '#D6CFEC',
  good: '#0F7A3D',
  warnBar: '#B7791F',
  bad: '#A12C2C',
};

export const protoTheme = {
  // Do not inherit the app's current theme (it may be dark or olive): the prototype shows the approved look
  inherit: false,
  algorithm: theme.defaultAlgorithm,
  token: {
    colorPrimary: C.primary,
    colorInfo: C.primary,
    colorLink: C.primary,
    colorSuccess: C.good,
    colorWarning: C.warnBar,
    colorError: C.bad,
    colorText: C.ink,
    colorTextSecondary: C.muted,
    colorTextDescription: C.muted,
    colorBorder: C.borderStrong,
    colorBorderSecondary: C.border,
    colorBgContainer: '#FFFFFF',
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    fontSize: 14,
    borderRadius: 12,
    borderRadiusLG: 18,
    controlHeight: 40,
  },
  components: {
    Button: { borderRadius: 999, borderRadiusLG: 999, borderRadiusSM: 999, fontWeight: 600, primaryShadow: 'none' },
    Modal: { titleFontSize: 18 },
  },
};
