/**
 * Single Source of Truth for The Lay Lawn Menu & Spotlight Dishes.
 * Used identically by Node.js backend (for authoritative price validation)
 * and browser frontend (for interactive menu rendering).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LAYLAWN_MENU = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MENU_DATA = [
    {
      id: 'basmati-ki-banawat',
      title: 'BASMATI KI BANAWAT',
      shortTitle: 'Basmati Rice',
      items: [
        { name: 'SAFED CHAWAL', priceDisplay: '₹99/-', variants: [{ label: 'Regular', price: 99 }], desc: 'Fresh scented long steamed rice', diet: 'veg' },
        { name: 'JEERA CHAWAL', priceDisplay: '₹159/-', variants: [{ label: 'Regular', price: 159 }], desc: 'Basmati rice tempered with cumin seed, chopped coriander and green chillies', diet: 'veg' },
        { name: 'SAFED CHAWAL (BENGALI STYLE)', priceDisplay: '₹179/-', variants: [{ label: 'Regular', price: 179 }], desc: 'Bengali rice preparation with Basmati rice tempered with mild aromatic vegetables perfected with cream and clarified butter', diet: 'veg' },
        { name: 'KAJU MATAR KI PULAO', priceDisplay: '₹179/-', variants: [{ label: 'Regular', price: 179 }], desc: 'Basmati rice pilaf cooked with green peas and aromatized Indian spices', diet: 'veg' },
        { name: 'NAWABI KACHI DUM MURGH BIRIYANI', priceDisplay: '₹269/-', variants: [{ label: 'Chicken', price: 269 }], desc: 'Kolkata style aromatized rice preparation slow cooked with flavourful chicken', diet: 'nonveg', special: true },
        { name: 'NAWABI KACHI DUM MUTTON BIRIYANI', priceDisplay: '₹329/-', variants: [{ label: 'Mutton', price: 329 }], desc: 'Authentic Kolkata style basmati pilaf Dum cooked with flavourful marinated mutton aromatized with special Indian spices', diet: 'nonveg', special: true },
      ],
    },
    {
      id: 'breads-basket',
      title: 'BREADS BASKET',
      shortTitle: 'Breads',
      items: [
        { name: 'TANDOORI ROTI', priceDisplay: '₹49 / ₹59', variants: [{ label: 'Plain', price: 49 }, { label: 'Butter', price: 59 }], desc: 'Plain • Butter', diet: 'veg' },
        { name: 'CHOICE OF NAAN', priceDisplay: '₹79 / ₹89 / ₹99 / ₹119 / ₹129', variants: [{ label: 'Plain', price: 79 }, { label: 'Butter', price: 89 }, { label: 'Lassan', price: 99 }, { label: 'Peshwari', price: 119 }, { label: 'Chilli Cheese', price: 129 }], desc: 'Plain • Butter • Lassan • Peshwari • Chilli Cheese', diet: 'veg' },
        { name: 'CHOICE OF KULCHA', priceDisplay: '₹99 / ₹109 / ₹119 / ₹129', variants: [{ label: 'Aloo', price: 99 }, { label: 'Masala', price: 109 }, { label: 'Pyaaz', price: 119 }, { label: 'Paneer', price: 129 }], desc: 'Aloo • Masala • Pyaaz • Paneer', diet: 'veg' },
        { name: 'TANDOORI PARATHA (LACCHA)', priceDisplay: '₹119 / ₹129', variants: [{ label: 'Plain', price: 119 }, { label: 'Butter', price: 129 }], desc: 'Plain • Butter', diet: 'veg' },
        { name: 'KEEMA KULCHA', priceDisplay: '₹249/-', variants: [{ label: 'Regular', price: 249 }], desc: 'Spiced chicken mince stuffed kulcha', diet: 'nonveg', special: true },
      ],
    },
    {
      id: 'simmering-soups',
      title: 'SIMMERING SOUPS',
      shortTitle: 'Soups',
      items: [
        { name: 'CREAM OF TOMATO WITH GARLIC TOAST BREAD', priceDisplay: '₹179/-', variants: [{ label: 'Veg', price: 179 }], desc: 'Semi thick infused basil tomato along with cream and croutons', diet: 'veg' },
        { name: 'MINISTRONE VERDURE', priceDisplay: '₹149/-', variants: [{ label: 'Veg', price: 149 }], desc: 'Fresh tomato and vegetable broth with parmesan cheese and pasta', diet: 'veg' },
        { name: 'CREAM OF BROCOLLI SOUP', priceDisplay: '₹179/-', variants: [{ label: 'Veg', price: 179 }], desc: 'Broccoli puree along celery, leek, cream and EVO', diet: 'veg', special: true },
        { name: 'MUSHROOM CAPPUCCINO', priceDisplay: '₹199/-', variants: [{ label: 'Veg', price: 199 }], desc: 'A rich earthy soup; served in mugs finished with dollop of frothed milk', diet: 'veg', special: true },
        { name: 'ASIAN CLEAR BROTH SOUP', priceDisplay: '₹119/-', variants: [{ label: 'Veg', price: 119 }], desc: 'Vegetable cooked in a liquid stock, seasoned with salt and pepper', diet: 'veg' },
        { name: 'CREAMY SWEET CORN SOUP (V/NV)', priceDisplay: '₹159 / ₹179', variants: [{ label: 'Veg', price: 159 }, { label: 'Non-Veg', price: 179 }], desc: 'Creamy and aromatic sweetcorn soup with a pinch of white pepper', diet: 'both' },
        { name: 'HOT N SOUR SOUP (V/NV)', priceDisplay: '₹159 / ₹179', variants: [{ label: 'Veg', price: 159 }, { label: 'Non-Veg', price: 179 }], desc: 'Spicy and flavours mix of broth with soy & garlic fragrant', diet: 'both' },
        { name: 'MANCHOW SOUP (V/NV)', priceDisplay: '₹159 / ₹179', variants: [{ label: 'Veg', price: 159 }, { label: 'Non-Veg', price: 179 }], desc: 'Hot n spicy tangy clear vegetable broth soup served with fried noodles', diet: 'both', spicy: true },
        { name: 'LEMON CORIANDER SOUP (V/NV)', priceDisplay: '₹159 / ₹179', variants: [{ label: 'Veg', price: 159 }, { label: 'Non-Veg', price: 179 }], desc: 'Hot n fresh blend of lemonish & cilantro flavoured soup', diet: 'both' },
        { name: 'MURG KALIMIRCH SHORBA', priceDisplay: '₹209/-', variants: [{ label: 'Non-Veg', price: 209 }], desc: 'Chicken and black pepper soup with Indian spices', diet: 'nonveg' },
        { name: 'TOM YUM KUNG', priceDisplay: '₹209/-', variants: [{ label: 'Prawn', price: 209 }], desc: 'Spicy Thai prawn soup with lemon grass, galangal and bird chillies', diet: 'nonveg', special: true },
        { name: 'LUNG FUNG SOUP', priceDisplay: '₹209/-', variants: [{ label: 'Non-Veg', price: 209 }], desc: 'Lemon coriander based topped with snow egg foam', diet: 'nonveg', special: true },
      ],
    },
    {
      id: 'fresh-salads',
      title: 'FRESH SALADS',
      shortTitle: 'Salads',
      items: [
        { name: 'GREEN SALAD', priceDisplay: '₹79/-', variants: [{ label: 'Veg', price: 79 }], desc: 'Crisp seasonal garden greens', diet: 'veg' },
        { name: 'MASALA PAPAD (3PC)', priceDisplay: '₹59/-', variants: [{ label: '3 Pc', price: 59 }], desc: 'Spiced crispy papad topped with tangy onion-tomato mix', diet: 'veg' },
        { name: 'PAPAD BASKET (6PC)', priceDisplay: '₹99/-', variants: [{ label: '6 Pc', price: 99 }], desc: 'Assorted crispy papad basket', diet: 'veg' },
        { name: 'KIMCHI SALAD', priceDisplay: '₹169/-', variants: [{ label: 'Veg', price: 169 }], desc: 'Traditional fermented spicy Korean cabbage salad', diet: 'veg' },
        { name: 'CAESAR SALAD (V/NV)', priceDisplay: '₹189 / ₹209', variants: [{ label: 'Veg', price: 189 }, { label: 'Non-Veg', price: 209 }], desc: 'Classic romaine lettuce, croutons, parmesan & creamy Caesar dressing', diet: 'both' },
      ],
    },
    {
      id: 'hors-d-oeuvre',
      title: 'HORS-D OEUVRE',
      shortTitle: "Hors-d'Oeuvre",
      items: [
        { name: 'DEEP-FRIED JO JO POTATOES', priceDisplay: '₹169/-', variants: [{ label: 'Veg', price: 169 }], desc: 'Plain & simple potato wedges', diet: 'veg' },
        { name: 'CORN BHEL', priceDisplay: '₹179/-', variants: [{ label: 'Veg', price: 179 }], desc: 'Corn kernel and assorted mixture', diet: 'veg' },
        { name: 'CRISPY CHILLI HONEY POTATO', priceDisplay: '₹199/-', variants: [{ label: 'Veg', price: 199 }], desc: 'Crispy matchstick potato in sweet n sour sauce', diet: 'veg' },
        { name: 'CHINA TOWN MANCHURIAN BALLS', priceDisplay: '₹199/-', variants: [{ label: 'Veg', price: 199 }], desc: 'Tangra special veg. Manchurian balls', diet: 'veg' },
        { name: 'CRISPY CORN PEPPER SALT', priceDisplay: '₹229/-', variants: [{ label: 'Veg', price: 229 }], desc: 'Crisp golden corns tossed with onion, garlic, lemon', diet: 'veg' },
        { name: 'SINGAPORE STYLE SPRING ROLL', priceDisplay: '₹229/-', variants: [{ label: 'Veg', price: 229 }], desc: 'Spicy Singapore style roll; hot garlic sauce', diet: 'veg', spicy: true, special: true },
        { name: 'CRISPY CHILLI BABYCORN', priceDisplay: '₹229/-', variants: [{ label: 'Veg', price: 229 }], desc: 'Crisp babycorns tossed in spicy chilly garlic sauce', diet: 'veg', spicy: true },
        { name: 'CRISPY CHILLY MUSHROOM', priceDisplay: '₹239/-', variants: [{ label: 'Veg', price: 239 }], desc: 'Coated mushroom deep-fried tossed in hot n sour', diet: 'veg' },
        { name: 'RED PEPPER PANEER', priceDisplay: '₹239/-', variants: [{ label: 'Veg', price: 239 }], desc: 'Semi-gravy Delhi style delicacies', diet: 'veg' },
        { name: 'TANGRA STYLE CHILLI PANEER', priceDisplay: '₹239/-', variants: [{ label: 'Veg', price: 239 }], desc: "Everyone's favourite wok tossed cottage cheese", diet: 'veg' },
        { name: "POPEY'S CHEESE SPINACH ROLL", priceDisplay: '₹249/-', variants: [{ label: 'Veg', price: 249 }], desc: "The Sailor Man's favourite", diet: 'veg', special: true },
        { name: '"THE LAY LAWN" NACHOS (V/NV)', priceDisplay: '₹199 / ₹239', variants: [{ label: 'Veg', price: 199 }, { label: 'Non-Veg', price: 239 }], desc: 'Masala + Chicken + Cheese + House dips + Nachos', diet: 'both' },
        { name: 'AJWAINI CRUSTED CHICKEN PAKORA', priceDisplay: '₹259/-', variants: [{ label: 'Non-Veg', price: 259 }], desc: 'Spiced ajwaini crusted chicken bites', diet: 'nonveg' },
        { name: 'CRISPY FRIED CHICKEN', priceDisplay: '₹259/-', variants: [{ label: 'Non-Veg', price: 259 }], desc: 'A flavoursome legendary fried chicken; house dips', diet: 'nonveg' },
        { name: 'SCHEZWAN FRIED CHICKEN', priceDisplay: '₹279/-', variants: [{ label: 'Non-Veg', price: 279 }], desc: 'Appetizing hot n spicy sezwan style fried chicken', diet: 'nonveg' },
        { name: 'DRUMS OF HEAVEN', priceDisplay: '₹269/-', variants: [{ label: 'Non-Veg', price: 269 }], desc: 'Deep-fried drumstick tossed with pepper and onion', diet: 'nonveg' },
        { name: 'TANGRA STYLE CHILLY CHICKEN', priceDisplay: '₹279/-', variants: [{ label: 'Non-Veg', price: 279 }], desc: 'Tangra style wok tossed chicken stir fry', diet: 'nonveg', spicy: true, special: true },
        { name: 'HOT GARLIC CHICKEN', priceDisplay: '₹279/-', variants: [{ label: 'Non-Veg', price: 279 }], desc: 'Chicken flavored with onion, garlic and red chillies', diet: 'nonveg', spicy: true },
        { name: 'CHICKEN PEPPER SALT', priceDisplay: '₹279/-', variants: [{ label: 'Non-Veg', price: 279 }], desc: 'Fried chicken in pepper, lemon and five spices', diet: 'nonveg' },
        { name: 'LAT MEI KAI CHICKEN', priceDisplay: '₹299/-', variants: [{ label: 'Non-Veg', price: 299 }], desc: 'Chicken sautéed in ginger, garlic and sweet sour', diet: 'nonveg' },
        { name: 'FISH PEPPER SALT', priceDisplay: '₹329/-', variants: [{ label: 'Non-Veg', price: 329 }], desc: 'Fried fish tossed in onion, garlic, lemon and pepper', diet: 'nonveg' },
        { name: 'PAN FRIED GARLIC FISH', priceDisplay: '₹329/-', variants: [{ label: 'Non-Veg', price: 329 }], desc: 'Semi-dried fried fish finish with garlic fragrant', diet: 'nonveg' },
        { name: 'CHILLI GARLIC PRAWN', priceDisplay: '₹349/-', variants: [{ label: 'Non-Veg', price: 349 }], desc: 'Fried prawn tossed in garlic pepper sauce', diet: 'nonveg' },
      ],
    },
    {
      id: 'western-nibbles',
      title: 'WESTERN NIBBLES',
      shortTitle: 'Western Nibbles',
      items: [
        { name: 'MASALA FRENCH FRIES', priceDisplay: '₹159/-', variants: [{ label: 'Veg', price: 159 }], desc: 'Fried potato sprinkled with secret masala', diet: 'veg' },
        { name: 'MORNEY CHEESE LOADED FRIES', priceDisplay: '₹169/-', variants: [{ label: 'Veg', price: 169 }], desc: 'Finger fried potato topped with cheese sauce', diet: 'veg', special: true },
        { name: 'MACHO NACHO', priceDisplay: '₹179/-', variants: [{ label: 'Veg', price: 179 }], desc: 'Masala • Cheese • Nachos', diet: 'veg' },
        { name: 'MEXICAN WRAP', priceDisplay: '₹259/-', variants: [{ label: 'Veg', price: 259 }], desc: 'Stuffed with trio bell pepper, lettuce, salsa, sour cream wrap in pita', diet: 'veg' },
        { name: '"THE LAY LAWN" OF WINGS', priceDisplay: '₹339/-', variants: [{ label: 'Non-Veg', price: 339 }], desc: 'Our own styled Bar BBQ Chicken Wings', diet: 'nonveg', special: true },
        { name: 'FINGERED FISH', priceDisplay: '₹359/-', variants: [{ label: 'Non-Veg', price: 359 }], desc: 'Traditional fish finger; homemade tartar sauce', diet: 'nonveg', special: true },
        { name: 'OH! BRUSCHETTA', priceDisplay: '₹259 / ₹269 / ₹279 / ₹299', variants: [{ label: 'Feta', price: 259 }, { label: 'Mushrooms', price: 269 }, { label: 'Scrambled Egg', price: 279 }, { label: 'Chicken', price: 299 }], desc: 'Smoked Tomato & Basil with Roasted Pepper herbs (Feta / Mushrooms / Scrambled Egg / Chicken)', diet: 'both', special: true },
        { name: 'CHICKEN SOUVLAKI', priceDisplay: '₹359/-', variants: [{ label: 'Non-Veg', price: 359 }], desc: 'Juicy chicken in a secret Lebanese dressing grilled; with Pita & roasted garlic Tzatziki', diet: 'nonveg', special: true },
        { name: 'PRAWN ON TOAST', priceDisplay: '₹399/-', variants: [{ label: 'Non-Veg', price: 399 }], desc: 'Minced shrimp paste marinated secret spices, spread on bread, fried; served with spicy mayo', diet: 'nonveg', special: true },
        { name: 'PRAWN AGLIO OLIO', priceDisplay: '₹399/-', variants: [{ label: 'Non-Veg', price: 399 }], desc: 'Do we need to tell more?? Tender prawns marinated in lemon dressing tossed with extra virgin olive oil and garlic', diet: 'nonveg', spicy: true, special: true },
        { name: 'CRISPY FRIED CALAMARI', priceDisplay: '₹429/-', variants: [{ label: 'Non-Veg', price: 429 }], desc: 'Milk soaked calamari coated with semolina, deep fried', diet: 'nonveg', special: true },
      ],
    },
    {
      id: 'pizza-thin-crust',
      title: 'PIZZA (THIN CRUST)',
      shortTitle: 'Thin Crust Pizza',
      items: [
        { name: 'MARGHERITA', priceDisplay: '₹279/-', variants: [{ label: 'Veg', price: 279 }], desc: 'Tomato sauce and mozzarella cheese', diet: 'veg' },
        { name: 'VEGETABLE SUPREMO', priceDisplay: '₹329/-', variants: [{ label: 'Veg', price: 329 }], desc: 'Tomato sauce, mozzarella cheese, tri-colored peppers sautéed, mushrooms, corn, jalapenos, caramelized onions', diet: 'veg', special: true },
        { name: 'FUNGHI', priceDisplay: '₹299/-', variants: [{ label: 'Veg', price: 299 }], desc: 'Tomato sauce, mozzarella cheese, tri-colored peppers sautéed, mushroom', diet: 'veg' },
        { name: 'POLLO', priceDisplay: '₹359/-', variants: [{ label: 'Non-Veg', price: 359 }], desc: 'Tomato sauce, mozzarella cheese, chicken, fresh onions, corn', diet: 'nonveg' },
      ],
    },
    {
      id: 'oven-gratinated',
      title: 'OVEN GRATINATED',
      shortTitle: 'Oven Gratinated',
      items: [
        { name: 'MAC & CHEESE', priceDisplay: '₹349/-', variants: [{ label: 'Veg', price: 349 }], desc: 'Traditional mac and cheese rich creamy sauce', diet: 'veg', special: true },
        { name: 'AU GRATIN (VEG/CHICKEN)', priceDisplay: '₹349 / ₹379', variants: [{ label: 'Veg', price: 349 }, { label: 'Chicken', price: 379 }], desc: 'Veg / Chicken in creamy cheese sauce & baked', diet: 'both', special: true },
        { name: 'LASAGNA', priceDisplay: '₹349 / ₹379', variants: [{ label: 'Vegetable', price: 349 }, { label: 'Minced Meat', price: 379 }], desc: 'Traditional lasagna with vegetables in layers with choice of Vegetable / Minced Meat', diet: 'both', special: true },
      ],
    },
    {
      id: 'sandwich',
      title: 'SANDWICH',
      shortTitle: 'Sandwiches',
      subtitle: 'Choice of Brown / White Bread • Served with Fries • If Grilled, Extra ₹10/-',
      items: [
        { name: 'BOMBAY SPICY CHATPATA SANDWICH', priceDisplay: '₹169/-', variants: [{ label: 'Regular', price: 169 }, { label: 'Grilled (+₹10)', price: 179 }], desc: 'Spiced street-style vegetable & chutney sandwich served with fries', diet: 'veg', special: true },
        { name: 'GARDEN FRESH SANDWICH', priceDisplay: '₹169/-', variants: [{ label: 'Regular', price: 169 }, { label: 'Grilled (+₹10)', price: 179 }], desc: 'Crisp fresh garden vegetables served with fries', diet: 'veg' },
        { name: 'MASALA EGG MAYO SANDWICH', priceDisplay: '₹179/-', variants: [{ label: 'Regular', price: 179 }, { label: 'Grilled (+₹10)', price: 189 }], desc: 'Spiced creamy egg mayo filling served with fries', diet: 'nonveg' },
        { name: 'ROASTED GRILLED CHICKEN SANDWICH', priceDisplay: '₹199/-', variants: [{ label: 'Regular', price: 199 }, { label: 'Grilled (+₹10)', price: 209 }], desc: 'Succulent roasted grilled chicken sandwich served with fries', diet: 'nonveg' },
      ],
    },
    {
      id: 'pasta-fondue',
      title: 'PASTA / FONDUE',
      shortTitle: 'Pasta & Fondue',
      subtitle: 'Spaghetti / Penne • Choice of Sauce',
      items: [
        { name: 'TRADITIONAL TOMATO', priceDisplay: '₹365/-', variants: [{ label: 'Spaghetti', price: 365 }, { label: 'Penne', price: 365 }], desc: 'Basil, olive ragu, pinch of red chili & parmesan', diet: 'veg' },
        { name: 'CREAMY CHEESE AMERICAN CORN & BROCCOLI', priceDisplay: '₹365/-', variants: [{ label: 'Spaghetti', price: 365 }, { label: 'Penne', price: 365 }], desc: 'Rich cheesy sauce tossed with sweet corn & broccoli', diet: 'veg', special: true },
        { name: 'DEL BORNE MIXED SAUCE', priceDisplay: '₹365/-', variants: [{ label: 'Spaghetti', price: 365 }, { label: 'Penne', price: 365 }], desc: 'Signature velvety pink mixed sauce pasta', diet: 'veg', special: true },
        { name: 'AOP, OLIVE OIL, GARLIC, CHILLI FLAKES, PARSLEY & LIME', priceDisplay: '₹365/-', variants: [{ label: 'Spaghetti', price: 365 }, { label: 'Penne', price: 365 }], desc: 'Classic aglio olio e peperoncino with zesty lime', diet: 'veg', spicy: true },
        { name: 'THE LAY LAWN MAGIC ESSENCE FONDUE', priceDisplay: '₹525/-', variants: [{ label: 'Fondue Pot', price: 525 }], desc: 'Melted imported cheese flavored with apple & ginger', diet: 'veg', special: true },
        { name: 'DARK CHOCOLATE FONDUE', priceDisplay: '₹525/-', variants: [{ label: 'Fondue Pot', price: 525 }], desc: 'Hot rich creamy dark chocolate served with seasonal fruits', diet: 'veg', special: true },
      ],
    },
    {
      id: 'sher-e-kebabs',
      title: 'SHER E KEBABS',
      shortTitle: 'Sher e Kebabs',
      subgroups: [
        {
          label: 'NON-VEG',
          tone: 'nonveg',
          items: [
            { name: 'PHAUDAR MURGH LAAL TIKKA', priceDisplay: '₹349/-', variants: [{ label: 'Portion', price: 349 }], desc: 'Chunks of chicken in Rubabdar mix; bhatti grilled', diet: 'nonveg' },
            { name: 'NAZAFGARH KA TANDOORI MURGH', priceDisplay: '₹349 / ₹529', variants: [{ label: 'Half', price: 349 }, { label: 'Full', price: 529 }], desc: 'Half / Full — Chicken marinated in spicy Indian yoghurt mix; grilled in clay oven', diet: 'nonveg', special: true },
            { name: 'TAZIK SAHI MURGH KEBAB', priceDisplay: '₹359/-', variants: [{ label: 'Portion', price: 359 }], desc: 'Chicken in cashew nut mix; creamy cheese', diet: 'nonveg' },
            { name: 'MURGH ROZALI KEBAB', priceDisplay: '₹359/-', variants: [{ label: 'Portion', price: 359 }], desc: 'Cheesy minced chicken stuffed with cheese dip', diet: 'nonveg', special: true },
            { name: 'THAI BASIL MURGH TIKKA', priceDisplay: '₹359/-', variants: [{ label: 'Portion', price: 359 }], desc: 'Chicken minced with grated boiled egg', diet: 'nonveg' },
            { name: 'MUMTAZ TANGDI', priceDisplay: '₹369/-', variants: [{ label: 'Portion', price: 369 }], desc: 'Chicken drumsticks in saffron yoghurt & cashew', diet: 'nonveg', special: true },
            { name: 'MURGH GILAFI SEEKH KEBAB', priceDisplay: '₹369/-', variants: [{ label: 'Portion', price: 369 }], desc: 'Chicken mince with Indian spices, nuts & cheese', diet: 'nonveg' },
            { name: 'KANDHARI SEEKH KEBAB', priceDisplay: '₹399/-', variants: [{ label: 'Portion', price: 399 }], desc: 'Mutton blended with Mughal aromats; barbecued', diet: 'nonveg', special: true },
            { name: 'ADRAKI GHOST PAANZA', priceDisplay: '₹449/-', variants: [{ label: 'Portion', price: 449 }], desc: "Braised mutton rib marinated with chef's secrets", diet: 'nonveg', special: true },
            { name: 'ACHARI MACHLI', priceDisplay: '₹449/-', variants: [{ label: 'Portion', price: 449 }], desc: 'Bekti marinated with rich tandoori spice; cooked in clay pot', diet: 'nonveg', spicy: true },
            { name: 'PAHARI MACHLI', priceDisplay: '₹449/-', variants: [{ label: 'Portion', price: 449 }], desc: 'Indian herbs with tandoori spice, cilantro & chilli', diet: 'nonveg' },
            { name: 'JINGHA NIZAMI', priceDisplay: '₹499/-', variants: [{ label: 'Portion', price: 499 }], desc: "King prawn steeped in the chef's special spicy marinade & grilled", diet: 'nonveg', special: true },
            { name: 'BANJARA JINGHA', priceDisplay: '₹499/-', variants: [{ label: 'Portion', price: 499 }], desc: 'Three pepper flavoured tandoori marinated, char grilled prawn', diet: 'nonveg' },
          ],
        },
        {
          label: 'VEGETARIAN',
          tone: 'veg',
          items: [
            { name: 'SUBZ HARIYALI SEEKH', priceDisplay: '₹359/-', variants: [{ label: 'Portion', price: 359 }], desc: 'Vegetable seekh kebabs cooked on skewers', diet: 'veg' },
            { name: 'PANEER MAKHMALI', priceDisplay: '₹359/-', variants: [{ label: 'Portion', price: 359 }], desc: 'Cottage cheese coated with cashew paste tandoori masala', diet: 'veg', special: true },
            { name: 'CLASSIC ACHARI PANEER TIKKA', priceDisplay: '₹369/-', variants: [{ label: 'Portion', price: 369 }], desc: 'Cottage cheese made in clay oven marinated in Indian pickle, yoghurt and unique ingredients', diet: 'veg' },
            { name: 'BHARWAN ALOO ATISH', priceDisplay: '₹369/-', variants: [{ label: 'Portion', price: 369 }], desc: 'Traditional Indian stuffed tandoori aloo', diet: 'veg' },
            { name: 'PERI PERI STUFFED MUSHROOM', priceDisplay: '₹399/-', variants: [{ label: 'Portion', price: 399 }], desc: 'A mushroom duplex with peri peri marination', diet: 'veg', spicy: true, special: true },
            { name: 'MALAI BROCOLI', priceDisplay: '₹449/-', variants: [{ label: 'Portion', price: 449 }], desc: 'Blanched broccoli coated with yoghurt, cheese and secret spices', diet: 'veg' },
          ],
        },
      ],
    },
    {
      id: 'classic-traditional-sets',
      title: 'CLASSIC TRADITIONAL SETS',
      shortTitle: 'Classic Sets',
      items: [
        { name: 'THYME SCENTED CREAMY PORCINI MUSHROOM RISOTTO', priceDisplay: '₹349/-', variants: [{ label: 'Veg', price: 349 }, { label: 'With Add-on Chicken (+₹39)', price: 388 }], desc: 'Parmesan cheese, dash of truffle oil (Add on Chicken: ₹39/-)', diet: 'veg', special: true },
        { name: 'MEDITERRANEAN SPICE MARINATED PAN-SEARED COTTAGE CHEESE', priceDisplay: '₹349/-', variants: [{ label: 'Veg', price: 349 }], desc: 'Steak, herb crushed potato, fresh local garden leaves, pepper couli', diet: 'veg' },
        { name: 'CHICKEN ENCHILADAS', priceDisplay: '₹369/-', variants: [{ label: 'Non-Veg', price: 369 }], desc: 'Cheesy chicken enchiladas with melted cheese in a baking dish', diet: 'nonveg' },
        { name: 'ENGLISH STYLED FISH AND CHIPS', priceDisplay: '₹379/-', variants: [{ label: 'Non-Veg', price: 379 }], desc: 'Served with tartar sauce and balsamic', diet: 'nonveg' },
        { name: 'GRILLED CHICKEN SERVED WITH MASHED POTATOES', priceDisplay: '₹399/-', variants: [{ label: 'Non-Veg', price: 399 }], desc: 'Sautéed veg with red wine mushroom jus', diet: 'nonveg' },
        { name: 'GRILLED KOLKATA BHETKI SERVED WITH MASHED POTATOES', priceDisplay: '₹439/-', variants: [{ label: 'Non-Veg', price: 439 }], desc: 'Sautéed vegetables with lemon butter sauce / chia seeds', diet: 'nonveg' },
      ],
    },
    {
      id: 'oriental-kitchen',
      title: 'ORIENTAL KITCHEN',
      shortTitle: 'Oriental Kitchen',
      subgroups: [
        {
          label: 'WOK TOSSED (Paneer / Chicken / Prawns or Fish)',
          tone: 'gold',
          items: [
            { name: 'VEGETABLE DUMPLINGS IN CHILLI SOYA', priceDisplay: '₹269/-', variants: [{ label: 'Veg', price: 269 }], desc: 'Wok tossed vegetable dumplings in chilli soya sauce', diet: 'veg' },
            { name: 'MIXED VEG IN GREEN CHILLI SAUCE', priceDisplay: '₹279/-', variants: [{ label: 'Veg', price: 279 }], desc: 'Garden vegetables in fiery green chilli glaze', diet: 'veg' },
            { name: 'SOYA CHILLI', priceDisplay: '₹289 / ₹329 / ₹369', variants: [{ label: 'Paneer', price: 289 }, { label: 'Chicken', price: 329 }, { label: 'Prawns or Fish', price: 369 }], desc: 'Paneer / Chicken / Prawns or Fish', diet: 'both' },
            { name: 'KUNG PAO', priceDisplay: '₹289 / ₹329 / ₹369', variants: [{ label: 'Paneer', price: 289 }, { label: 'Chicken', price: 329 }, { label: 'Prawns or Fish', price: 369 }], desc: 'Paneer / Chicken / Prawns or Fish', diet: 'both', special: true },
            { name: 'HONG KONG', priceDisplay: '₹299 / ₹339 / ₹379', variants: [{ label: 'Paneer', price: 299 }, { label: 'Chicken', price: 339 }, { label: 'Prawns or Fish', price: 379 }], desc: 'Paneer / Chicken / Prawns or Fish', diet: 'both' },
            { name: 'SZECHUAN', priceDisplay: '₹299 / ₹339 / ₹379', variants: [{ label: 'Paneer', price: 299 }, { label: 'Chicken', price: 339 }, { label: 'Prawns or Fish', price: 379 }], desc: 'Paneer / Chicken / Prawns or Fish', diet: 'both', spicy: true },
            { name: 'HUNAN', priceDisplay: '₹339 / ₹379', variants: [{ label: 'Chicken', price: 339 }, { label: 'Prawns or Fish', price: 379 }], desc: 'Chicken / Prawns or Fish', diet: 'nonveg' },
            { name: 'TANGRA STYLE CHILLI BLAST', priceDisplay: '₹339 / ₹379', variants: [{ label: 'Chicken', price: 339 }, { label: 'Prawns or Fish', price: 379 }], desc: 'Chicken / Prawns or Fish', diet: 'nonveg', special: true },
            { name: 'CHILLI GARLIC', priceDisplay: '₹339 / ₹379', variants: [{ label: 'Chicken', price: 339 }, { label: 'Prawns or Fish', price: 379 }], desc: 'Chicken / Prawns or Fish', diet: 'nonveg', spicy: true },
          ],
        },
        {
          label: 'RICE & NOODLES STAPLES (Veg / Egg / Chicken / Prawns)',
          tone: 'gold',
          items: [
            { name: 'VEGETABLE FRIED RICE', priceDisplay: '₹159 / ₹169 / ₹199 / ₹229', variants: [{ label: 'Veg', price: 159 }, { label: 'Egg', price: 169 }, { label: 'Chicken', price: 199 }, { label: 'Prawns', price: 229 }], desc: 'Veg / Egg / Chicken / Prawns', diet: 'both' },
            { name: 'SEZCHUAN FRIED RICE', priceDisplay: '₹189 / ₹209 / ₹229 / ₹249', variants: [{ label: 'Veg', price: 189 }, { label: 'Egg', price: 209 }, { label: 'Chicken', price: 229 }, { label: 'Prawns', price: 249 }], desc: 'Veg / Egg / Chicken / Prawns', diet: 'both', spicy: true },
            { name: 'VEGETABLE HAKKA NOODLES', priceDisplay: '₹159 / ₹169 / ₹199 / ₹229', variants: [{ label: 'Veg', price: 159 }, { label: 'Egg', price: 169 }, { label: 'Chicken', price: 199 }, { label: 'Prawns', price: 229 }], desc: 'Veg / Egg / Chicken / Prawns', diet: 'both' },
            { name: 'SEZCHUAN HAKKA NOODLES', priceDisplay: '₹189 / ₹209 / ₹229 / ₹249', variants: [{ label: 'Veg', price: 189 }, { label: 'Egg', price: 209 }, { label: 'Chicken', price: 229 }, { label: 'Prawns', price: 249 }], desc: 'Veg / Egg / Chicken / Prawns', diet: 'both' },
            { name: 'CHILLI GARLIC NOODLES', priceDisplay: '₹199 / ₹219 / ₹239 / ₹259', variants: [{ label: 'Veg', price: 199 }, { label: 'Egg', price: 219 }, { label: 'Chicken', price: 239 }, { label: 'Prawns', price: 259 }], desc: 'Veg / Egg / Chicken / Prawns', diet: 'both' },
            { name: 'CANTONESE GRAVY CHOPSUEY', priceDisplay: '₹219 / ₹239 / ₹259 / ₹279', variants: [{ label: 'Veg', price: 219 }, { label: 'Egg', price: 239 }, { label: 'Chicken', price: 259 }, { label: 'Prawns', price: 279 }], desc: 'Veg / Egg / Chicken / Prawns', diet: 'both' },
            { name: 'AMERICAN CHOPSUEY', priceDisplay: '₹239 / ₹269 / ₹289', variants: [{ label: 'Veg', price: 239 }, { label: 'Egg', price: 269 }, { label: 'Chicken', price: 289 }], desc: 'Veg / Egg / Chicken', diet: 'both', special: true },
          ],
        },
        {
          label: 'THAI-THAI',
          tone: 'sakura',
          items: [
            { name: 'THAI GREEN CURRY (V/NV)', priceDisplay: '₹319 / ₹339', variants: [{ label: 'Veg', price: 319 }, { label: 'Non-Veg', price: 339 }], desc: 'Aromatic Thai green curry', diet: 'both', special: true },
            { name: 'THAI RED CURRY (V/NV)', priceDisplay: '₹319 / ₹339', variants: [{ label: 'Veg', price: 319 }, { label: 'Non-Veg', price: 339 }], desc: 'Spiced Thai red curry', diet: 'both', special: true },
            { name: 'THE LAY LAWN KHOWSUEY (V/NV)', priceDisplay: '₹359 / ₹379', variants: [{ label: 'Veg', price: 359 }, { label: 'Non-Veg', price: 379 }], desc: 'Burmese-inspired coconut noodle bowl with condiments', diet: 'both', special: true },
          ],
        },
      ],
    },
    {
      id: 'delhi-ki-galiyon-se',
      title: 'DELHI KI GALIYON SE',
      shortTitle: 'Delhi Gravies',
      items: [
        { name: 'CHICKEN BHARTA', priceDisplay: '₹379/-', variants: [{ label: 'Non-Veg', price: 379 }], desc: 'Shredded chicken in thin light sweet n sour gravy, sprinkled cilantro', diet: 'nonveg', special: true },
        { name: 'MURGH LAZEEZ TIKKA MASALA', priceDisplay: '₹389/-', variants: [{ label: 'Non-Veg', price: 389 }], desc: 'Chunks of spicy char grilled chicken pieces simmered in creamy tomato sauce & spices', diet: 'nonveg', spicy: true },
        { name: 'SAAG WALE MURGH', priceDisplay: '₹389/-', variants: [{ label: 'Non-Veg', price: 389 }], desc: 'With-bone chicken in rich spinach gravy', diet: 'nonveg' },
        { name: 'RARA MURGH', priceDisplay: '₹399/-', variants: [{ label: 'Non-Veg', price: 399 }], desc: 'Spicy chicken mince in rich gravy', diet: 'nonveg', special: true },
        { name: 'MURGH AAP KI PASAAND', priceDisplay: '₹379/-', variants: [{ label: 'Butter Chicken', price: 379 }, { label: 'Reshmi Masala', price: 379 }, { label: 'Kadai', price: 379 }, { label: 'Do Piyaza', price: 379 }], desc: 'Butter Chicken • Reshmi Masala • Kadai • Do Piyaza', diet: 'nonveg', special: true },
        { name: 'DUM KI SUBZ PANCHAMEL', priceDisplay: '₹299/-', variants: [{ label: 'Veg', price: 299 }], desc: 'Assorted Indian veggies in rich creamy gravy', diet: 'veg' },
        { name: 'ALOO AAP KI PASAND', priceDisplay: '₹279/-', variants: [{ label: 'Veg', price: 279 }], desc: 'Rich creamy gravy house-special preparation', diet: 'veg' },
        { name: 'VILAITI SABZI DESI MASALA', priceDisplay: '₹279/-', variants: [{ label: 'Veg', price: 279 }], desc: 'Melody of English veggies in spinach and creamy sauce', diet: 'veg' },
        { name: 'KHUMB MATTAR MASALA', priceDisplay: '₹339/-', variants: [{ label: 'Veg', price: 339 }], desc: 'Rich creamy gravy with mushroom & green peas', diet: 'veg', special: true },
        { name: 'CHOICE OF PANEER GRAVY', priceDisplay: '₹349/-', variants: [{ label: 'Palak', price: 349 }, { label: 'Butter Masala', price: 349 }, { label: 'Kadai', price: 349 }], desc: 'Palak / Butter Masala / Kadai', diet: 'veg', special: true },
      ],
    },
    {
      id: 'mughal-e-darbar',
      title: 'MUGHAL E DARBAR',
      shortTitle: 'Mughal e Darbar',
      items: [
        { name: 'MUTTON DO PIYAJA', priceDisplay: '₹439/-', variants: [{ label: 'Mutton', price: 439 }], desc: 'Mutton in traditional spicy gravy; fried onion', diet: 'nonveg' },
        { name: 'MUTTON ROGANJOSH', priceDisplay: '₹449/-', variants: [{ label: 'Mutton', price: 449 }], desc: 'Kashmiri style curried mutton with Indian spices', diet: 'nonveg', special: true },
        { name: 'BHUNA GHOST', priceDisplay: '₹529/-', variants: [{ label: 'Mutton Boneless', price: 529 }], desc: "Mutton boneless cooked in rich and spicy gravy, touch of chef's secret spice", diet: 'nonveg', special: true, spicy: true },
        { name: 'SAAG MUTTON', priceDisplay: '₹449/-', variants: [{ label: 'Mutton', price: 449 }], desc: 'With-bone mutton cooked in rich palak gravy', diet: 'nonveg' },
        { name: 'HIGHWAY 35 SPECIAL MUTTON', priceDisplay: '₹459/-', variants: [{ label: 'Mutton', price: 459 }], desc: 'Our chef special curated mutton delicacy', diet: 'nonveg', special: true },
        { name: 'MUTTON PEPPER FRY', priceDisplay: '₹449/-', variants: [{ label: 'Mutton', price: 449 }], desc: 'Succulent Indian spiced lamb pieces; tempered with mustard and curry leaf', diet: 'nonveg', spicy: true },
      ],
    },
    {
      id: 'from-the-bengal',
      title: 'FROM THE BENGAL',
      shortTitle: 'From The Bengal',
      items: [
        { name: 'KOLKATA STYLE MACCHLI CURRY', priceDisplay: '₹499/-', variants: [{ label: 'Fish Curry', price: 499 }], desc: 'Traditional home style curry cooked slowly', diet: 'nonveg' },
        { name: 'CHINGRI MALAI CURRY', priceDisplay: '₹529/-', variants: [{ label: 'Jumbo Prawns', price: 529 }], desc: 'Famous Bengali dish made of jumbo prawns slow cooked in rich coconut cream gravy seasoned with mustard and other Bengali spices', diet: 'nonveg' },
        { name: 'SARSOON WALA MACCHI', priceDisplay: '₹499/-', variants: [{ label: 'Kolkata Bhetki', price: 499 }], desc: 'Kolkata bhetki cooked in rich cashew nut & mustard gravy', diet: 'nonveg' },
      ],
    },
  ];

  const SPOTLIGHT_DISHES = [
    {
      title: 'Nawabi Kachi Dum Biriyani',
      menuName: 'NAWABI KACHI DUM MURGH BIRIYANI',
      category: 'Basmati Ki Banawat',
      categoryId: 'basmati-ki-banawat',
      priceDisplay: '₹269 / ₹329',
      variants: [
        { label: 'Murgh (Chicken)', price: 269, canonicalName: 'NAWABI KACHI DUM MURGH BIRIYANI', canonicalVariant: 'Chicken' },
        { label: 'Mutton', price: 329, canonicalName: 'NAWABI KACHI DUM MUTTON BIRIYANI', canonicalVariant: 'Mutton' },
      ],
      desc: 'Authentic Kolkata-style fragrant basmati pilaf slow-cooked on dum with royal spices and tender marinated meat.',
      accent: 'from-gold-500/20 via-amber-900/10 to-obsidian-900',
      diet: 'nonveg',
      special: true,
      spicy: false,
      icon: 'biriyani',
    },
    {
      title: 'The Lay Lawn Magic Essence Fondue',
      menuName: 'THE LAY LAWN MAGIC ESSENCE FONDUE',
      category: 'Pasta / Fondue',
      categoryId: 'pasta-fondue',
      priceDisplay: '₹525/-',
      variants: [{ label: 'Fondue Pot', price: 525 }],
      desc: 'Velvety melted imported cheese delicately infused with crisp apple & aromatic ginger — our lounge centrepiece.',
      accent: 'from-sakura-400/20 via-rose-900/10 to-obsidian-900',
      diet: 'veg',
      special: true,
      spicy: false,
      icon: 'fondue',
    },
    {
      title: 'Chingri Malai Curry',
      menuName: 'CHINGRI MALAI CURRY',
      category: 'From The Bengal',
      categoryId: 'from-the-bengal',
      priceDisplay: '₹529/-',
      variants: [{ label: 'Jumbo Prawns', price: 529 }],
      desc: 'Celebrated Bengali delicacy of jumbo prawns simmered gently in lush coconut cream, mustard, and heirloom spices.',
      accent: 'from-gold-400/20 via-emeraldChef/10 to-obsidian-900',
      diet: 'nonveg',
      special: false,
      spicy: false,
      icon: 'prawn',
    },
    {
      title: 'Grilled Kolkata Bhetki',
      menuName: 'GRILLED KOLKATA BHETKI SERVED WITH MASHED POTATOES',
      category: 'Classic Traditional Sets',
      categoryId: 'classic-traditional-sets',
      priceDisplay: '₹439/-',
      variants: [{ label: 'Non-Veg', price: 439 }],
      desc: 'Char-kissed Kolkata Bhetki fillet paired with velvety mashed potatoes, sautéed vegetables, lemon butter & chia seeds.',
      accent: 'from-emeraldChef/20 via-teal-950/15 to-obsidian-900',
      diet: 'nonveg',
      special: false,
      spicy: false,
      icon: 'fish',
    },
    {
      title: 'Highway 35 Special Mutton',
      menuName: 'HIGHWAY 35 SPECIAL MUTTON',
      category: 'Mughal e Darbar',
      categoryId: 'mughal-e-darbar',
      priceDisplay: '₹459/-',
      variants: [{ label: 'Mutton', price: 459 }],
      desc: 'Our signature chef-curated mutton slow-braised in deeply layered dark spices for an unforgettable royal finish.',
      accent: 'from-chiliRed/20 via-amber-950/15 to-obsidian-900',
      diet: 'nonveg',
      special: true,
      spicy: false,
      icon: 'darbar',
    },
    {
      title: 'Prawn Aglio Olio',
      menuName: 'PRAWN AGLIO OLIO',
      category: 'Western Nibbles',
      categoryId: 'western-nibbles',
      priceDisplay: '₹399/-',
      variants: [{ label: 'Non-Veg', price: 399 }],
      desc: 'Tender prawns marinated in zesty lemon dressing, tossed in extra virgin olive oil, toasted garlic, and red chilli warmth.',
      accent: 'from-sakura-400/20 via-gold-500/10 to-obsidian-900',
      diet: 'nonveg',
      special: true,
      spicy: true,
      icon: 'garlic',
    },
  ];

  /**
   * Builds a flat authoritative lookup map: "ITEM_NAME__VARIANT_LABEL" -> { name, variantLabel, price }
   */
  function buildPriceLookup() {
    const map = new Map();
    const registerItems = (items) => {
      for (const item of items) {
        for (const variant of item.variants) {
          map.set(`${item.name}__${variant.label}`, {
            name: item.name,
            variantLabel: variant.label,
            price: variant.price,
          });
        }
      }
    };

    for (const category of MENU_DATA) {
      if (category.subgroups) {
        for (const sg of category.subgroups) {
          registerItems(sg.items);
        }
      } else if (category.items) {
        registerItems(category.items);
      }
    }
    return map;
  }

  return { MENU_DATA, SPOTLIGHT_DISHES, buildPriceLookup };
});
