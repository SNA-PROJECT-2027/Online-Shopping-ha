import { createContext, useContext, useState } from "react";

const TRANSLATIONS = {
  ENG: {
    home: "Home",
    collections: "Collections",
    newNav: "New",
    cart: "Cart",
    men: "MEN",
    women: "WOMEN",
    kids: "KIDS",
    searchPlaceholder: "Search",
    newCollection: "NEW COLLECTION",
    summerYear: "Summer\n2024",
    goToShop: "Go To Shop",
    newThisWeek: "NEW THIS WEEK",
    seeAll: "See All",
    xivCollections: "XIV COLLECTIONS 23-24",
    all: "(ALL)",
    filters: "Filters",
    sorts: "Sorts",
    lessToMore: "Less to more",
    moreToLess: "More to Less",
    moreBtn: "More",
    approachTitle: "OUR APPROACH TO FASHION DESIGN",
    approachBody:
      "at elegant vogue, we blend creativity with craftsmanship to create fashion that transcends trends and stands the test of time. each design is meticulously crafted, ensuring the highest quality exquisite finish",
    info: "INFO",
    languages: "LANGUAGES",
    technologies: "TECHNOLOGIES",
    nfc: "Near-field communication",
  },
  ESP: {
    home: "Inicio",
    collections: "Colecciones",
    newNav: "Nuevo",
    cart: "Carrito",
    men: "HOMBRE",
    women: "MUJER",
    kids: "NIÑOS",
    searchPlaceholder: "Buscar",
    newCollection: "NUEVA COLECCIÓN",
    summerYear: "Verano\n2024",
    goToShop: "Ir a la Tienda",
    newThisWeek: "NUEVO ESTA SEMANA",
    seeAll: "Ver Todo",
    xivCollections: "XIV COLECCIONES 23-24",
    all: "(TODO)",
    filters: "Filtros",
    sorts: "Ordenar",
    lessToMore: "Menor a mayor",
    moreToLess: "Mayor a menor",
    moreBtn: "Más",
    approachTitle: "NUESTRO ENFOQUE EN EL DISEÑO DE MODA",
    approachBody:
      "en elegant vogue, combinamos creatividad y artesanía para crear moda que trasciende las tendencias y resiste el paso del tiempo. cada diseño está meticulosamente elaborado con un acabado exquisito",
    info: "INFO",
    languages: "IDIOMAS",
    technologies: "TECNOLOGÍAS",
    nfc: "Comunicación de campo cercano",
  },
  SVE: {
    home: "Hem",
    collections: "Kollektioner",
    newNav: "Nytt",
    cart: "Varukorg",
    men: "HERR",
    women: "DAM",
    kids: "BARN",
    searchPlaceholder: "Sök",
    newCollection: "NY KOLLEKTION",
    summerYear: "Sommar\n2024",
    goToShop: "Gå till Butik",
    newThisWeek: "NYTT DENNA VECKA",
    seeAll: "Visa Alla",
    xivCollections: "XIV KOLLEKTIONER 23-24",
    all: "(ALLA)",
    filters: "Filter",
    sorts: "Sortera",
    lessToMore: "Lägst till högst",
    moreToLess: "Högst till lägst",
    moreBtn: "Mer",
    approachTitle: "VÅR SYN PÅ MODEDESIGN",
    approachBody:
      "på elegant vogue förenar vi kreativitet och hantverk för att skapa mode som överlever trender. varje plagg skapas med omsorg för högsta kvalitet och finish",
    info: "INFO",
    languages: "SPRÅK",
    technologies: "TEKNOLOGIER",
    nfc: "Närfältskommunikation",
  },
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(
    () => localStorage.getItem("xiv_language") || "ENG"
  );

  const changeLanguage = (lang) => {
    const code = TRANSLATIONS[lang] ? lang : "ENG";
    setLanguage(code);
    localStorage.setItem("xiv_language", code);
  };

  const t = TRANSLATIONS[language] || TRANSLATIONS.ENG;

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
