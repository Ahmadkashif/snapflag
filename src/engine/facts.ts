/** What the rules ask about a product. A missing fact means "we don't know", never "no". */
export type Facts = {
  food?: boolean; alcohol?: boolean; tobacco?: boolean; hot?: boolean; rotisserie?: boolean;
  beverage?: boolean; ready?: boolean; carbonated?: boolean; sweetened?: boolean; artificial?: boolean;
  addedSugar?: number; sugar8?: number; juice?: number; milk?: boolean; coffeeTea?: boolean; coffee?: boolean; soda?: boolean; kombucha?: boolean;
  energy?: boolean; caffeine8?: number; caffeineTotal?: number; stimulant?: boolean; medical?: boolean; meal?: boolean;
  confection?: boolean; flour?: boolean; chilled?: boolean; gum?: boolean; sugarFree?: boolean; baking?: boolean;
  bar?: boolean; proteinBar?: boolean; trailMix?: boolean; candyPieces?: boolean; nutFruitFirst?: boolean; fruitSnack?: boolean; realFruit?: boolean; marshmallow?: boolean; poppedCorn?: boolean;
  dessert?: boolean; bakery?: boolean; breakfastPastry?: boolean;
};
export type FactKey = keyof Facts;

/** The question a person answers from the label when a rule needs a fact we don't have. */
export const questions: Partial<Record<FactKey, { ask: string; hint: string; number?: string }>> = {
  hot: { ask: "Is it hot when you sell it?", hint: "Food sold hot, ready to eat, is not allowed, except hot rotisserie chicken." },
  ready: { ask: "Is it ready to drink?", hint: "Say no for powders and concentrates you mix at home." },
  carbonated: { ask: "Is it fizzy?", hint: "Look for \"carbonated water\" in the ingredients." },
  sweetened: { ask: "Is it sweetened?", hint: "Sugar, syrup, honey or any sweetener in the ingredients counts." },
  artificial: { ask: "Does it have an artificial sweetener?", hint: "Look for aspartame, sucralose, acesulfame potassium, saccharin or neotame." },
  addedSugar: { ask: "How much added sugar is in one serving?", hint: "Nutrition Facts, the line \"Includes ... g Added Sugars\".", number: "grams" },
  sugar8: { ask: "How much total sugar is in 8 fluid ounces?", hint: "Total sugars, divided by the serving size in fluid ounces, times 8.", number: "grams" },
  juice: { ask: "How much of it is juice?", hint: "The label says \"contains ...% juice\", near the top of the Nutrition Facts.", number: "percent" },
  milk: { ask: "Does it contain milk, soy, rice or another milk substitute?", hint: "Look in the ingredients." },
  coffeeTea: { ask: "Is it mostly coffee or tea?", hint: "Coffee or tea should be the first ingredient after water." },
  energy: { ask: "Is it sold to give you energy?", hint: "Words such as energy, boost or performance on the front." },
  caffeine8: { ask: "How much caffeine is in 8 fluid ounces?", hint: "Often printed near the ingredients. Divide by the can's ounces, times 8.", number: "milligrams" },
  caffeineTotal: { ask: "How much caffeine is in the whole can or bottle?", hint: "Often printed near the ingredients.", number: "milligrams" },
  stimulant: { ask: "Does it list taurine, guarana, ginseng, glucuronolactone or yerba mate?", hint: "Look in the ingredients." },
  confection: { ask: "Is it candy?", hint: "Sugar or sweetener with chocolate, fruit, nuts or flavorings, made as bars, drops or pieces." },
  flour: { ask: "Does it list flour?", hint: "Look for wheat flour, rice flour or any other flour in the ingredients." },
  chilled: { ask: "Does it have to be kept cold?", hint: "The label says keep refrigerated or keep frozen." },
  sugarFree: { ask: "Is it sugar free?", hint: "The front of the pack says so." },
  baking: { ask: "Is it sold for baking?", hint: "Baking chips, sprinkles and the like, from the baking shelf." },
  candyPieces: { ask: "Does the mix have candy pieces in it?", hint: "Chocolate, candy-coated pieces or yogurt-coated pieces." },
  nutFruitFirst: { ask: "Are nuts, seeds or real fruit most of it?", hint: "They come first in the ingredients." },
  realFruit: { ask: "Is it real fruit with no added sugar?", hint: "Fruit first in the ingredients, and 0 g added sugars." },
  poppedCorn: { ask: "Is it already popped?", hint: "Say no for microwave bags." },
  dessert: { ask: "Is it a packaged sweet snack such as a cookie or cake?", hint: "Sealed, ready to eat, and keeps for weeks on the shelf." },
  bakery: { ask: "Was it baked or finished in your store?", hint: "Say no if it came sealed from a factory." },
  proteinBar: { ask: "Is it a protein or meal bar?", hint: "The front of the pack leads with protein or nutrition." },
};

/** What each kind of product is. `typical` holds what is nearly always so; the label or a person can say otherwise. */
export type Kind = { name: string; group: string; typical: Facts };
/** Shapes a product nearly never has unless its kind says so. */
const plainShape = { gum: false, trailMix: false, poppedCorn: false, marshmallow: false, fruitSnack: false, proteinBar: false } satisfies Facts;
const drink = (f: Facts): Facts => ({ food: true, hot: false, beverage: true, ready: true, confection: false, dessert: false, alcohol: false, ...plainShape, ...f });
const food = (f: Facts): Facts => ({ food: true, hot: false, beverage: false, confection: false, dessert: false, alcohol: false, ...plainShape, ...f });
const candy = (f: Facts): Facts => food({ confection: true, chilled: false, baking: false, bar: false, ...f });
const sweet = (f: Facts): Facts => food({ dessert: true, bakery: false, chilled: false, breakfastPastry: false, bar: false, ...f });
const not = (f: Facts = {}): Facts => ({ food: false, ...f });
const plain = { milk: false, juice: 0, coffeeTea: false, coffee: false, soda: false, kombucha: false, energy: false, medical: false, meal: false } satisfies Facts;
/** Kinds whose labels almost never list ginseng, taurine and the like: 8 of 7,792 US labels of these kinds. See eval/RESULTS.md. */
const calm = { ...plain, stimulant: false } satisfies Facts;

export const kinds = {
  soda: { name: "Soda", group: "Drinks", typical: drink({ ...plain, soda: true, carbonated: true, sweetened: true, addedSugar: 39, sugar8: 26 }) },
  dietSoda: { name: "Diet or zero sugar soda", group: "Drinks", typical: drink({ ...calm, soda: true, carbonated: true, sweetened: true, artificial: true, addedSugar: 0, sugar8: 0 }) },
  lightSoda: { name: "Low sugar or prebiotic soda", group: "Drinks", typical: drink({ ...plain, soda: true, carbonated: true, sweetened: true }) },
  steviaSoda: { name: "Soda sweetened only with stevia", group: "Drinks", typical: drink({ ...plain, soda: true, carbonated: true, sweetened: true, artificial: false, addedSugar: 0, sugar8: 0 }) },
  water: { name: "Plain water", group: "Drinks", typical: drink({ ...calm, carbonated: false, sweetened: false, addedSugar: 0, sugar8: 0 }) },
  sparklingWater: { name: "Sparkling water, unsweetened", group: "Drinks", typical: drink({ ...calm, carbonated: true, sweetened: false, artificial: false, addedSugar: 0, sugar8: 0 }) },
  sweetSparkling: { name: "Sweetened sparkling water", group: "Drinks", typical: drink({ ...plain, carbonated: true, sweetened: true }) },
  sparklingOther: { name: "Flavored sparkling water", group: "Drinks", typical: drink({ ...plain, carbonated: true }) },
  flavoredWater: { name: "Flavored or vitamin water", group: "Drinks", typical: drink({ ...plain, carbonated: false }) },
  sports: { name: "Sports drink", group: "Drinks", typical: drink({ ...plain, carbonated: false, sweetened: true }) },
  sportsZero: { name: "Zero sugar sports drink", group: "Drinks", typical: drink({ ...plain, carbonated: false, sweetened: true, artificial: true, addedSugar: 0, sugar8: 0 }) },
  electrolyte: { name: "Rehydration drink such as Pedialyte", group: "Drinks", typical: drink({ ...plain, carbonated: false, medical: true, sweetened: true }) },
  energy: { name: "Energy drink", group: "Drinks", typical: drink({ milk: false, coffeeTea: false, coffee: false, soda: false, kombucha: false, juice: 0, medical: false, meal: false, energy: true, sweetened: true }) },
  energyShot: { name: "Energy shot", group: "Drinks", typical: drink({ milk: false, coffeeTea: false, coffee: false, soda: false, kombucha: false, juice: 0, medical: false, meal: false, energy: true, sweetened: true, carbonated: false, caffeine8: 800, caffeineTotal: 200 }) },
  coffeeEnergy: { name: "Coffee energy drink", group: "Drinks", typical: drink({ ...plain, coffee: true, coffeeTea: true, energy: undefined, carbonated: false, sweetened: true, milk: true }) },
  coffeeMilk: { name: "Bottled coffee with milk", group: "Drinks", typical: drink({ ...plain, coffee: true, coffeeTea: true, milk: true, carbonated: false, sweetened: true }) },
  coffeeDrink: { name: "Bottled coffee", group: "Drinks", typical: drink({ ...plain, milk: undefined, coffee: true, coffeeTea: true, carbonated: false }) },
  sweetTea: { name: "Sweetened tea", group: "Drinks", typical: drink({ ...plain, coffeeTea: true, carbonated: false, sweetened: true }) },
  dietTea: { name: "Diet or zero sugar tea", group: "Drinks", typical: drink({ ...plain, coffeeTea: true, carbonated: false, sweetened: true, addedSugar: 0, sugar8: 0 }) },
  tea: { name: "Unsweetened tea", group: "Drinks", typical: drink({ ...plain, coffeeTea: true, carbonated: false, sweetened: false, addedSugar: 0, sugar8: 0 }) },
  teaDrink: { name: "Bottled tea", group: "Drinks", typical: drink({ ...plain, coffeeTea: true, carbonated: false }) },
  kombucha: { name: "Kombucha", group: "Drinks", typical: drink({ ...plain, kombucha: true, coffeeTea: true, carbonated: true, sweetened: true }) },
  juice100: { name: "100% juice", group: "Drinks", typical: drink({ ...calm, juice: 100, carbonated: false, sweetened: false, addedSugar: 0 }) },
  juice: { name: "Juice", group: "Drinks", typical: drink({ ...plain, juice: undefined, carbonated: false }) },
  juiceDrink: { name: "Juice drink, punch or lemonade", group: "Drinks", typical: drink({ ...plain, juice: undefined, carbonated: false, sweetened: true }) },
  sparklingJuice: { name: "Sparkling juice", group: "Drinks", typical: drink({ ...plain, juice: undefined, carbonated: true }) },
  milk: { name: "Milk", group: "Drinks", typical: drink({ ...calm, milk: true, carbonated: false }) },
  milkDrink: { name: "Flavored milk or shake", group: "Drinks", typical: drink({ ...calm, milk: true, carbonated: false, sweetened: true }) },
  plantMilk: { name: "Plant milk", group: "Drinks", typical: drink({ ...calm, milk: true, carbonated: false }) },
  mealDrink: { name: "Protein or meal drink", group: "Drinks", typical: drink({ ...plain, milk: undefined, meal: true, carbonated: false, sweetened: true }) },
  drinkMix: { name: "Drink mix, sweetened", group: "Drinks", typical: drink({ ...plain, ready: false, carbonated: false, sweetened: true }) },
  drinkMixOther: { name: "Drink mix or drops", group: "Drinks", typical: drink({ ...plain, ready: false, carbonated: false }) },
  coffeeTeaDry: { name: "Coffee or tea to brew", group: "Drinks", typical: drink({ ...plain, coffeeTea: true, coffee: undefined, ready: false, carbonated: false, sweetened: false, addedSugar: 0, sugar8: 0 }) },
  cocoa: { name: "Cocoa mix", group: "Drinks", typical: drink({ ...plain, ready: false, carbonated: false, sweetened: true, milk: undefined }) },
  mixer: { name: "Cocktail mixer, no alcohol", group: "Drinks", typical: drink({ ...plain, juice: undefined, carbonated: undefined, sweetened: true }) },
  fountain: { name: "Fountain drink or slush", group: "Drinks", typical: drink({ ...plain, soda: true, carbonated: undefined, sweetened: true, addedSugar: 39, sugar8: 26 }) },
  otherDrink: { name: "Another drink", group: "Drinks", typical: drink({}) },

  chocolate: { name: "Chocolate candy", group: "Candy", typical: candy({}) },
  chocolateWafer: { name: "Chocolate bar with wafer, cookie or pretzel", group: "Candy", typical: candy({}) },
  hardCandy: { name: "Hard candy, mints or lollipops", group: "Candy", typical: candy({ flour: false }) },
  gummy: { name: "Gummies, jellies or chews", group: "Candy", typical: candy({ flour: false }) },
  licorice: { name: "Licorice", group: "Candy", typical: candy({}) },
  candy: { name: "Other candy", group: "Candy", typical: candy({}) },
  gum: { name: "Gum", group: "Candy", typical: candy({ gum: true, flour: false, confection: true }) },
  marshmallow: { name: "Plain marshmallows", group: "Candy", typical: candy({ marshmallow: true, flour: false }) },
  coatedNuts: { name: "Chocolate or yogurt coated nuts, fruit or pretzels", group: "Candy", typical: candy({ flour: undefined }) },
  fruitSnack: { name: "Fruit snacks or fruit strips", group: "Candy", typical: candy({ fruitSnack: true, flour: false, confection: true }) },
  caramelCorn: { name: "Caramel or kettle corn", group: "Candy", typical: food({ poppedCorn: undefined, flour: false, chilled: false }) },
  coughDrop: { name: "Cough drops", group: "Medicine", typical: not() },

  bakingChips: { name: "Baking chips or sprinkles", group: "Baking", typical: food({ baking: true, confection: undefined }) },
  bakingMix: { name: "Baking mix or ingredient", group: "Baking", typical: food({ baking: true }) },
  granolaBar: { name: "Granola or cereal bar", group: "Snacks", typical: food({ bar: true, confection: undefined, flour: undefined, chilled: false, trailMix: false, baking: false }) },
  proteinBar: { name: "Protein or meal bar", group: "Snacks", typical: food({ bar: true, proteinBar: true, confection: undefined, flour: undefined, chilled: false, trailMix: false, baking: false }) },
  trailMix: { name: "Trail mix", group: "Snacks", typical: food({ trailMix: true, confection: false }) },
  nuts: { name: "Nuts or seeds", group: "Snacks", typical: food({ nutFruitFirst: true }) },
  driedFruit: { name: "Dried fruit", group: "Snacks", typical: food({ nutFruitFirst: true }) },
  chips: { name: "Chips, crackers or salty snacks", group: "Snacks", typical: food({}) },
  popcorn: { name: "Popcorn", group: "Snacks", typical: food({}) },
  jerky: { name: "Jerky or meat snacks", group: "Snacks", typical: food({}) },

  cookies: { name: "Packaged cookies", group: "Packaged sweets", typical: sweet({ flour: true }) },
  snackCake: { name: "Packaged cakes, pies or pastries", group: "Packaged sweets", typical: sweet({ flour: true }) },
  toasterPastry: { name: "Toaster pastries", group: "Packaged sweets", typical: sweet({ flour: true, breakfastPastry: true }) },
  crispyTreat: { name: "Marshmallow crisp bars", group: "Packaged sweets", typical: food({ dessert: true, confection: undefined, flour: undefined, bakery: false, chilled: false, breakfastPastry: false, bar: undefined }) },
  pudding: { name: "Pudding or gelatin cups", group: "Packaged sweets", typical: food({ dessert: undefined, bakery: false, breakfastPastry: false, bar: false }) },
  bakery: { name: "Baked in the store", group: "Food", typical: food({ dessert: true, bakery: true }) },
  iceCream: { name: "Ice cream or frozen treats", group: "Food", typical: food({ chilled: true }) },
  grocery: { name: "Groceries", group: "Food", typical: food({}) },
  coldPrepared: { name: "Cold sandwich, salad or deli food", group: "Food", typical: food({ hot: false }) },
  heatable: { name: "Food that may be sold hot", group: "Food", typical: { ...food({}), hot: undefined } },
  rotisserie: { name: "Rotisserie chicken", group: "Food", typical: { ...food({ rotisserie: true }), hot: undefined } },
  seeds: { name: "Seeds and plants that grow food", group: "Food", typical: food({}) },
  infant: { name: "Baby food or formula", group: "Food", typical: food({ milk: true, meal: true }) },

  hotFood: { name: "Hot food or hot drinks", group: "Never allowed", typical: { food: true, hot: true } },
  alcohol: { name: "Beer, wine or liquor", group: "Never allowed", typical: { food: true, alcohol: true } },
  tobacco: { name: "Tobacco and vapes", group: "Never allowed", typical: not({ tobacco: true }) },
  vitamins: { name: "Vitamins and supplements", group: "Never allowed", typical: not() },
  medicine: { name: "Medicine and first aid", group: "Never allowed", typical: not() },
  household: { name: "Household and paper goods", group: "Never allowed", typical: not() },
  personal: { name: "Soap, makeup and personal care", group: "Never allowed", typical: not() },
  pet: { name: "Pet food", group: "Never allowed", typical: not() },
  general: { name: "Anything else you can't eat", group: "Never allowed", typical: not() },
} satisfies Record<string, Kind>;
export type KindId = keyof typeof kinds;
export const isKind = (k: string): k is KindId => Object.hasOwn(kinds, k);
