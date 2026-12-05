import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from "@expo-google-fonts/ibm-plex-sans-arabic";

// Latin: Inter. Arabic: IBM Plex Sans Arabic.
//
// Both are loaded up front and selected per-language by <ThemeProvider>. This
// is a correctness fix, not a preference: the app ships a 448-line Arabic
// translation table with full RTL handling, and the previous typeface (Poppins)
// has NO Arabic glyph coverage — every Arabic screen was silently falling back
// to the platform font.
//
// Four weights each. Poppins shipped no regular weight, so every line of body
// copy in the app was set in Medium; 400 is the body weight from here on.
import {
  BricolageGrotesque_500Medium,
} from "@expo-google-fonts/bricolage-grotesque";
import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
} from "@expo-google-fonts/schibsted-grotesk";
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
} from "@expo-google-fonts/instrument-sans";

export const fontMap = {
  // Design experiment ("Refresh", Design lab): the candidate families.
  BricolageGrotesque_500Medium,
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
};
