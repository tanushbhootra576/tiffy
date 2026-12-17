import { useNavigation } from '@react-navigation/native';

export type TabName = 'Today' | 'Mess' | 'Order' | 'Tiffy' | 'Pass';

/** Bottom-tab navigation helper shared by screens. */
export function useTabNav(): { navigate: (tab: TabName) => void } {
  return useNavigation() as unknown as { navigate: (tab: TabName) => void };
}
