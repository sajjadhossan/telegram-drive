import type { AppLanguage } from './types';

export interface Translations {
  appName: string;
  tagline: string;
  // Navigation
  navFiles: string;
  navFolders: string;
  navTransfers: string;
  navTrash: string;
  navSettings: string;
  // Auth
  loginTitle: string;
  loginSubtitle: string;
  apiIdLabel: string;
  apiIdHint: string;
  apiHashLabel: string;
  phoneLabel: string;
  otpLabel: string;
  twoFactorLabel: string;
  sendOtp: string;
  verifyOtp: string;
  submitPassword: string;
  backToPhone: string;
  loggingIn: string;
  checkingGroup: string;
  creatingGroup: string;
  // Group Banner
  storageGroupLabel: string;
  storageGroupAutoCreated: string;
  storageGroupFound: string;
  forumTopicsEnabled: string;
  noSavedMessagesNote: string;
  // Drive actions
  uploadFile: string;
  newFolder: string;
  folderNamePlaceholder: string;
  create: string;
  cancel: string;
  confirm: string;
  delete: string;
  restore: string;
  download: string;
  searchPlaceholder: string;
  refresh: string;
  logout: string;
  // Categories
  catAll: string;
  catImage: string;
  catVideo: string;
  catAudio: string;
  catDocument: string;
  catArchive: string;
  catOther: string;
  // States
  loading: string;
  emptyFilesTitle: string;
  emptyFilesDesc: string;
  emptyTrashTitle: string;
  emptyTrashDesc: string;
  emptyTransfersTitle: string;
  emptyTransfersDesc: string;
  errorTitle: string;
  offlineBanner: string;
  // Transfers
  statusQueued: string;
  statusRunning: string;
  statusPaused: string;
  statusFloodWait: string;
  statusCompleted: string;
  statusFailed: string;
  statusCancelled: string;
  pause: string;
  resume: string;
  partProgress: string;
  // Settings
  language: string;
  theme: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  concurrencyLabel: string;
  accountTierLabel: string;
  maxFileSizeLabel: string;
  appVersionLabel: string;
  tierPremium: string;
  tierFree: string;
  deleteConfirmTitle: string;
  deleteConfirmDesc: string;
  logoutConfirmTitle: string;
  logoutConfirmDesc: string;
}

const bn: Translations = {
  appName: 'TGDrive MTProto',
  tagline: 'ব্যক্তিগত টেলিগ্রাম ক্লাউড ড্রাইভ (প্রাইভেট সুপারগ্রুপ ও টপিক ফোল্ডার)',
  navFiles: 'ফাইলসমূহ',
  navFolders: 'ফোল্ডার',
  navTransfers: 'আপলোড/ডাউনলোড',
  navTrash: 'ট্র্যাশ',
  navSettings: 'সেটিংস',
  loginTitle: 'টেলিগ্রাম MTProto লগইন',
  loginSubtitle: 'সাধারণ Bot API নয়—সরাসরি আপনার অ্যাকাউন্টের MTProto সেশন দিয়ে প্রাইভেট সুপারগ্রুপ তৈরি ও ব্যবহার করুন।',
  apiIdLabel: 'Telegram API ID',
  apiIdHint: 'my.telegram.org থেকে পাওয়া আপনার ব্যক্তিগত API ID ও API Hash দিন।',
  apiHashLabel: 'Telegram API Hash',
  phoneLabel: 'ফোন নম্বর (কান্ট্রি কোডসহ)',
  otpLabel: 'টেলিগ্রাম OTP কোড',
  twoFactorLabel: '২-স্টেপ ভেরিফিকেশন পাসওয়ার্ড (2FA)',
  sendOtp: 'OTP কোড পাঠান',
  verifyOtp: 'যাচাই ও লগইন করুন',
  submitPassword: 'পাসওয়ার্ড যাচাই করুন',
  backToPhone: 'ফোন নম্বর পরিবর্তন করুন',
  loggingIn: 'MTProto সংযোগ হচ্ছে...',
  checkingGroup: 'প্রাইভেট স্টোরেজ সুপারগ্রুপ খোঁজা হচ্ছে...',
  creatingGroup: 'নতুন প্রাইভেট সুপারগ্রুপ ও ফোল্ডার টপিক তৈরি হচ্ছে...',
  storageGroupLabel: 'স্টোরেজ গ্রুপ',
  storageGroupAutoCreated: 'স্বয়ংক্রিয়ভাবে নতুন প্রাইভেট সুপারগ্রুপ তৈরি হয়েছে',
  storageGroupFound: 'বিদ্যমান প্রাইভেট সুপারগ্রুপ পাওয়া গেছে',
  forumTopicsEnabled: 'ফোরাম টপিক সক্রিয় (প্রতিটি ফোল্ডার = ১টি টপিক)',
  noSavedMessagesNote: 'ফাইল Saved Messages-এ নয়, ডেডিকেটেড প্রাইভেট সুপারগ্রুপে রাখা হচ্ছে।',
  uploadFile: 'ফাইল আপলোড',
  newFolder: 'নতুন ফোল্ডার',
  folderNamePlaceholder: 'ফোল্ডার (টপিক)-এর নাম লিখুন',
  create: 'তৈরি করুন',
  cancel: 'বাতিল',
  confirm: 'নিশ্চিত করুন',
  delete: 'মুছুন',
  restore: 'পুনরুদ্ধার',
  download: 'ডাউনলোড',
  searchPlaceholder: 'ফাইল খুঁজুন...',
  refresh: 'রিফ্রেশ',
  logout: 'লগআউট',
  catAll: 'সব ফাইল',
  catImage: 'ছবি',
  catVideo: 'ভিডিও',
  catAudio: 'অডিও',
  catDocument: 'ডকুমেন্ট',
  catArchive: 'আর্কাইভ',
  catOther: 'অন্যান্য',
  loading: 'লোড হচ্ছে...',
  emptyFilesTitle: 'এই ফোল্ডারে কোনো ফাইল নেই',
  emptyFilesDesc: 'উপরের "ফাইল আপলোড" বাটনে ক্লিক করে সরাসরি এই টপিকে ফাইল আপলোড করুন।',
  emptyTrashTitle: 'ট্র্যাশ খালি',
  emptyTrashDesc: 'মুছে ফেলা ফাইলগুলো এখানে দেখা যাবে।',
  emptyTransfersTitle: 'কোনো চলমান ট্রান্সফার নেই',
  emptyTransfersDesc: 'বড় ফাইলের মাল্টি-পার্ট আপলোড ও FloodWait স্ট্যাটাস এখানে দেখা যাবে।',
  errorTitle: 'একটি সমস্যা হয়েছে',
  offlineBanner: 'ইন্টারনেট সংযোগ বিচ্ছিন্ন। সংযোগ ফিরলে কাজ আবার শুরু হবে।',
  statusQueued: 'অপেক্ষমাণ',
  statusRunning: 'চলছে',
  statusPaused: 'বিরতি',
  statusFloodWait: 'FloodWait অপেক্ষা',
  statusCompleted: 'সম্পন্ন',
  statusFailed: 'ব্যর্থ',
  statusCancelled: 'বাতিল',
  pause: 'বিরতি',
  resume: 'চালু',
  partProgress: 'পার্ট',
  language: 'ভাষা',
  theme: 'থিম',
  themeLight: 'লাইট',
  themeDark: 'ডার্ক',
  themeSystem: 'সিস্টেম',
  concurrencyLabel: 'মাল্টি-পার্ট সমান্তরাল আপলোড',
  accountTierLabel: 'অ্যাকাউন্টের ধরন',
  maxFileSizeLabel: 'সর্বোচ্চ ফাইল সাইজ সীমা',
  appVersionLabel: 'অ্যাপ সংস্করণ',
  tierPremium: 'Telegram Premium (৪ জিবি)',
  tierFree: 'Free অ্যাকাউন্ট (২ জিবি)',
  deleteConfirmTitle: 'ফাইলটি মুছে ফেলবেন?',
  deleteConfirmDesc: 'ফাইলটি প্রথমে ট্র্যাশে সরানো হবে। আপনি চাইলে পরে পুনরুদ্ধার বা স্থায়ীভাবে টেলিগ্রাম গ্রুপ থেকে মুছে ফেলতে পারবেন।',
  logoutConfirmTitle: 'লগআউট নিশ্চিত করুন',
  logoutConfirmDesc: 'আপনার MTProto সেশন এই ডিভাইস থেকে মুছে ফেলা হবে। টেলিগ্রাম গ্রুপের ফাইলগুলো সুরক্ষিত থাকবে।',
};

const en: Translations = {
  appName: 'TGDrive MTProto',
  tagline: 'Personal Telegram Cloud Drive (Private Supergroup & Topic Folders)',
  navFiles: 'Files',
  navFolders: 'Folders',
  navTransfers: 'Transfers',
  navTrash: 'Trash',
  navSettings: 'Settings',
  loginTitle: 'Telegram MTProto Sign In',
  loginSubtitle: 'Uses real MTProto Client API (no Bot API) with an auto-created private supergroup and forum topics.',
  apiIdLabel: 'Telegram API ID',
  apiIdHint: 'Obtain your personal API ID and API Hash from my.telegram.org.',
  apiHashLabel: 'Telegram API Hash',
  phoneLabel: 'Phone number (with country code)',
  otpLabel: 'Telegram OTP code',
  twoFactorLabel: 'Two-Step Verification password (2FA)',
  sendOtp: 'Send OTP Code',
  verifyOtp: 'Verify & Sign In',
  submitPassword: 'Submit Password',
  backToPhone: 'Change phone number',
  loggingIn: 'Connecting via MTProto...',
  checkingGroup: 'Checking for existing private storage supergroup...',
  creatingGroup: 'Creating dedicated private supergroup & forum topics...',
  storageGroupLabel: 'Storage Group',
  storageGroupAutoCreated: 'Auto-created new private supergroup',
  storageGroupFound: 'Found existing private supergroup',
  forumTopicsEnabled: 'Forum topics enabled (1 folder = 1 topic)',
  noSavedMessagesNote: 'Files are stored in your dedicated private supergroup, NOT Saved Messages.',
  uploadFile: 'Upload File',
  newFolder: 'New Folder',
  folderNamePlaceholder: 'Enter folder (topic) name',
  create: 'Create',
  cancel: 'Cancel',
  confirm: 'Confirm',
  delete: 'Delete',
  restore: 'Restore',
  download: 'Download',
  searchPlaceholder: 'Search files...',
  refresh: 'Refresh',
  logout: 'Log Out',
  catAll: 'All Files',
  catImage: 'Images',
  catVideo: 'Videos',
  catAudio: 'Audio',
  catDocument: 'Documents',
  catArchive: 'Archives',
  catOther: 'Other',
  loading: 'Loading...',
  emptyFilesTitle: 'No files in this folder',
  emptyFilesDesc: 'Click "Upload File" to upload directly into this Telegram forum topic.',
  emptyTrashTitle: 'Trash is empty',
  emptyTrashDesc: 'Soft-deleted files will appear here.',
  emptyTransfersTitle: 'No active transfers',
  emptyTransfersDesc: 'Multi-part upload progress and FloodWait countdowns appear here.',
  errorTitle: 'Something went wrong',
  offlineBanner: 'You are offline. Operations will resume when connection returns.',
  statusQueued: 'Queued',
  statusRunning: 'Running',
  statusPaused: 'Paused',
  statusFloodWait: 'FloodWait Pause',
  statusCompleted: 'Completed',
  statusFailed: 'Failed',
  statusCancelled: 'Cancelled',
  pause: 'Pause',
  resume: 'Resume',
  partProgress: 'Part',
  language: 'Language',
  theme: 'Theme',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeSystem: 'System',
  concurrencyLabel: 'Multi-part parallel workers',
  accountTierLabel: 'Account tier',
  maxFileSizeLabel: 'Max file size limit',
  appVersionLabel: 'App version',
  tierPremium: 'Telegram Premium (4 GB)',
  tierFree: 'Free Account (2 GB)',
  deleteConfirmTitle: 'Move file to Trash?',
  deleteConfirmDesc: 'The file will be soft-deleted locally first. You can restore it or permanently remove it from the Telegram group later.',
  logoutConfirmTitle: 'Confirm sign out',
  logoutConfirmDesc: 'Your local MTProto session will be removed from this device. Files inside your Telegram supergroup stay safe.',
};

const DICTIONARIES: Record<AppLanguage, Translations> = { bn, en };

export function getTranslations(lang: AppLanguage): Translations {
  return DICTIONARIES[lang] ?? bn;
}
