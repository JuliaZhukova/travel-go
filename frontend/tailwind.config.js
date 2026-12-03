/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#3B463C",      // Основний зел
        sage: "#6C836F",        // Другорядний підтон
        caramel: "#BE7D4B",     // Акцентний оранжевий
        amberbtn: "#D47E3E",    // Кнопки активні
        discount: "#9E473D",    // Кнопки і знижки
        sand: "#F5F3EF",        // Фон 2
        ivory: "#FAF9F6",       // Фон 3
        mutedbg: "#F2F2F2",     // Фон неактивних кнопок
        mutedtext: "#7A7A7A",   // Текст неактивних
        ink: "#1F2421",         // Основний текст
        star: "#DEC159",        // Зірочки рейтингу
      },
      fontFamily: {
        sans: ["Montserrat", "sans-serif"],
        serif: ['"Playfair Display"', "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};