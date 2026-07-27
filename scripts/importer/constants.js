import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(currentDirectory, '../..');
export const UPLOADS_DIR = path.join(PROJECT_ROOT, 'public', 'uploads');
export const PRODUCTS_FILE = path.join(PROJECT_ROOT, 'public', 'data', 'products.json');
export const REVIEW_FILE = path.join(PROJECT_ROOT, 'public', 'data', 'review.json');
export const REPORT_FILE = path.join(PROJECT_ROOT, 'public', 'data', 'import-report.json');
export const RENAME_MAP_FILE = path.join(PROJECT_ROOT, 'public', 'data', 'rename-map.json');
export const MANIFEST_FILE = path.join(PROJECT_ROOT, 'data', 'import-manifest.json');

export const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tif', '.tiff']);
export const DEFAULT_CURRENCY = 'Ks';
export const DEFAULT_CONFIDENCE_THRESHOLD = 0.90;

export const SIMPLE_CATEGORIES = ['Cosmetic', 'Electronic', 'Fashion', 'Home', 'Food', 'Other'];

export const PRODUCT_CATEGORIES = [
  'Face Wash', 'Cleanser', 'Moisturizer', 'Lotion', 'Body Wash', 'Lip Balm',
  'Serum', 'Sunscreen', 'Shampoo', 'Conditioner', 'Hand Cream', 'Deodorant',
  'Body Mist', 'Facial Foam', 'Micellar Water', 'Coffee', 'Snack', 'Food',
  'Medicine', 'Baby Care', 'Makeup', 'Soap', 'Other'
];

export const KNOWN_BRANDS = [
  'The Ordinary', 'Snail White', 'Shwe Pyi Nann', 'Skin Aqua', 'Mentholatum',
  'Garnier', 'Nivea', 'Vaseline', "Pond's", 'COSRX', 'Sunplay', 'UStar',
  'Bella', 'Dettol', 'Pantene', 'Shokubutsu', 'Deya', 'Benice', 'Clear',
  'Nescafe', 'Nescafé', 'Acnes', 'Maybelline', 'L’Oreal', "L'Oreal", 'Lifebuoy'
];

export const CATEGORY_RULES = {
  Cosmetic: ['cream', 'lotion', 'serum', 'cleanser', 'wash', 'shampoo', 'conditioner', 'sunscreen', 'uv', 'lip', 'makeup', 'powder', 'body oil', 'face', 'skin', 'acnes', 'cosmetic', 'soap', 'moistur', 'beauty', 'perfume', 'fragrance'],
  Electronic: ['phone', 'charger', 'cable', 'earbud', 'headphone', 'keyboard', 'mouse', 'speaker', 'electronic', 'battery', 'lamp', 'watch'],
  Fashion: ['shirt', 'dress', 'shoe', 'sandal', 'bag', 'jeans', 'fashion', 'sock', 'hat', 'cap', 'scarf'],
  Home: ['towel', 'bottle', 'mug', 'kitchen', 'cleaner', 'home', 'detergent', 'container', 'pillow', 'blanket'],
  Food: ['coffee', 'snack', 'noodle', 'food', 'drink', 'tea', 'milk', 'chocolate', 'candy', 'biscuit', 'sauce', 'water']
};

export const PRODUCT_TYPE_RULES = {
  'Micellar Water': ['micellar'],
  'Facial Foam': ['facial foam', 'face foam'],
  'Face Wash': ['face wash', 'facial wash'],
  Cleanser: ['cleanser', 'cleansing gel', 'cleansing water'],
  Moisturizer: ['moisturizer', 'moisturiser', 'moisture cream', 'facial cream'],
  Lotion: ['body lotion', 'lotion'],
  'Body Wash': ['body wash', 'shower gel'],
  'Lip Balm': ['lip balm', 'lip therapy', 'lip care'],
  Serum: ['serum'],
  Sunscreen: ['sunscreen', 'sun screen', 'sun protection', 'uv essence', 'spf'],
  Shampoo: ['shampoo'],
  Conditioner: ['conditioner'],
  'Hand Cream': ['hand cream', 'hand lotion'],
  Deodorant: ['deodorant', 'antiperspirant'],
  'Body Mist': ['body mist', 'body spray'],
  Coffee: ['coffee', 'cafe', 'café'],
  Snack: ['snack', 'biscuit', 'cookie', 'candy', 'chocolate', 'chips'],
  Medicine: ['medicine', 'tablet', 'capsule', 'syrup'],
  'Baby Care': ['baby', 'newborn'],
  Makeup: ['lipstick', 'foundation', 'compact powder', 'powder', 'mascara', 'makeup'],
  Soap: ['soap', 'bar soap']
};

export const COLOR_WORDS = [
  'black', 'white', 'blue', 'red', 'pink', 'green', 'purple', 'brown', 'orange',
  'yellow', 'gold', 'silver', 'clear', 'beige', 'coral', 'rose', 'nude', 'original'
];

export const VARIANT_WORDS = [
  ...COLOR_WORDS,
  'strawberry', 'cherry', 'watermelon', 'cocoa butter', 'cocoa radiant', 'aloe',
  'rosy lips', 'original care', 'vitamin b3', 'deep', 'bright', 'sensitive',
  'fresh', 'floral', 'mint', 'lemon', 'lavender', 'vanilla', 'honey'
];

export const FLAVOR_WORDS = [
  'strawberry', 'cherry', 'watermelon', 'cocoa butter', 'cocoa radiant', 'aloe',
  'mint', 'lemon', 'lavender', 'vanilla', 'honey', 'coffee', 'original', 'rose'
];

export const GENDER_WORDS = ['men', 'man', 'women', 'woman', 'unisex', 'kids', 'baby'];

export const GENERIC_FILENAME_PATTERN = /^(photo|img|image|dsc|pxl|0-02)[-_]|^[a-f0-9]{16,}/i;
