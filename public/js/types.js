// משותף לשרת ולדפדפן
export const TYPES = {
  who: 'מי מאיתנו?', trivia: 'טריוויה', childhood: 'ילדות אבודה', quote: 'מי אמר את זה?',
  truth: 'אמת או חרטא', choice: 'מה הגרעינר היה בוחר?', bet: 'שאלת הימור', majority: 'שאלת הרוב',
  gold: 'שאלת זהב', adopted: 'כמה אתה מכיר את הגרעינר שלך?', live: 'הגרעינר נגד המשפחה',
};
// הסבר הפתיחה. NARRATED=true כשכל ששת קובצי הקריינות נמצאים ב-public/vo (0.mp3 עד 5.mp3).
// הזמנים מכוונים למילים של הקריין; בלי קריין הכול רץ באותו סדר, מהר יותר.
export const NARRATED = false;
export const HOWTO_K = NARRATED ? 1 : 0.62;
export const HOWTO_MS = [15200, 14300, 16200, 14000, 13700, 14000].map(ms => Math.round(ms * HOWTO_K));
