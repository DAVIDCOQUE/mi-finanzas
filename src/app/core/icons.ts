import { addIcons } from 'ionicons';
import {
  addOutline, airplaneOutline, backspaceOutline, cardOutline, chevronBackOutline, barbellOutline, bagHandleOutline, bicycleOutline, briefcaseOutline, busOutline,
  cafeOutline, calendarOutline, carOutline, cartOutline, cashOutline, checkmarkCircleOutline, chevronForwardOutline, createOutline, ellipsisHorizontalOutline,
  flagOutline, gameControllerOutline, giftOutline, homeOutline, laptopOutline, languageOutline,
  medkitOutline, moonOutline, pawOutline, phonePortraitOutline, pieChartOutline, pricetagsOutline, receiptOutline, restaurantOutline,
  schoolOutline, settingsOutline, shieldCheckmarkOutline, shirtOutline, sparklesOutline, swapHorizontalOutline, swapVerticalOutline,
  trendingUpOutline, walletOutline, warningOutline, wifiOutline,
} from 'ionicons/icons';

/** Iconos que el usuario puede asignar a una categoría. */
const CATEGORY_ICON_DATA = {
  'cart-outline': cartOutline,
  'home-outline': homeOutline,
  'receipt-outline': receiptOutline,
  'wifi-outline': wifiOutline,
  'bus-outline': busOutline,
  'car-outline': carOutline,
  'barbell-outline': barbellOutline,
  'school-outline': schoolOutline,
  'language-outline': languageOutline,
  'restaurant-outline': restaurantOutline,
  'cafe-outline': cafeOutline,
  'bicycle-outline': bicycleOutline,
  'bag-handle-outline': bagHandleOutline,
  'game-controller-outline': gameControllerOutline,
  'medkit-outline': medkitOutline,
  'briefcase-outline': briefcaseOutline,
  'laptop-outline': laptopOutline,
  'trending-up-outline': trendingUpOutline,
  'cash-outline': cashOutline,
  'airplane-outline': airplaneOutline,
  'gift-outline': giftOutline,
  'paw-outline': pawOutline,
  'shirt-outline': shirtOutline,
  'phone-portrait-outline': phonePortraitOutline,
  'ellipsis-horizontal-outline': ellipsisHorizontalOutline,
};

export const CATEGORY_ICONS: readonly string[] = Object.keys(CATEGORY_ICON_DATA);

/** Registra los iconos empaquetados; Ionicons no los descarga de la red. */
export function registerIcons(): void {
  addIcons({
    ...CATEGORY_ICON_DATA,
    'add-outline': addOutline,
    'backspace-outline': backspaceOutline,
    'calendar-outline': calendarOutline,
    'card-outline': cardOutline,
    'checkmark-circle-outline': checkmarkCircleOutline,
    'chevron-back-outline': chevronBackOutline,
    'chevron-forward-outline': chevronForwardOutline,
    'create-outline': createOutline,
    'flag-outline': flagOutline,
    'moon-outline': moonOutline,
    'pie-chart-outline': pieChartOutline,
    'pricetags-outline': pricetagsOutline,
    'settings-outline': settingsOutline,
    'shield-checkmark-outline': shieldCheckmarkOutline,
    'sparkles-outline': sparklesOutline,
    'swap-horizontal-outline': swapHorizontalOutline,
    'swap-vertical-outline': swapVerticalOutline,
    'wallet-outline': walletOutline,
    'warning-outline': warningOutline,
  });
}
