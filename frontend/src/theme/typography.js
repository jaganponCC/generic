/** Typography: Plex Sans body; Plex Mono for titles / section labels / button variant. */

const Typography = (fontSans, fontMono) => ({
    htmlFontSize: 16,
    fontFamily: fontSans,
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    fontWeightBold: 600,
    h1: { fontFamily: fontMono, fontWeight: 600, fontSize: '2.25rem', lineHeight: 1.25, letterSpacing: '-0.02em' },
    h2: { fontFamily: fontMono, fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.3, letterSpacing: '-0.01em' },
    h3: { fontFamily: fontMono, fontWeight: 600, fontSize: '1.375rem', lineHeight: 1.35 },
    h4: { fontFamily: fontMono, fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.4 },
    h5: { fontFamily: fontMono, fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
    h6: { fontFamily: fontMono, fontWeight: 500, fontSize: '0.875rem', lineHeight: 1.5 },
    caption: { fontFamily: fontSans, fontWeight: 400, fontSize: '0.75rem', lineHeight: 1.5 },
    body1: { fontFamily: fontSans, fontSize: '0.875rem', lineHeight: 1.57 },
    body2: { fontFamily: fontSans, fontSize: '0.8125rem', lineHeight: 1.5 },
    subtitle1: { fontFamily: fontMono, fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.5 },
    subtitle2: { fontFamily: fontMono, fontSize: '0.8125rem', fontWeight: 500, lineHeight: 1.5 },
    overline: { fontFamily: fontMono, fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', lineHeight: 1.5 },
    button: { fontFamily: fontMono, textTransform: 'none', fontWeight: 600, fontSize: '0.875rem' },
});

export default Typography;
