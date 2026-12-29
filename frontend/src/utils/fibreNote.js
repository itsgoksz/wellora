// Subway India's nutrition chart does not list fibre. Calories, protein, carbs and fat for Subway items are
// exactly what Subway prints, but their fibre is an estimate built from the bread/wrap, vegetables and filling.
export const FIBRE_ESTIMATE_TEXT = "Fibre is an estimate: Subway doesn't publish it. Everything else is from Subway India's own nutrition chart.";
export const hasEstimatedFibre = (name) => /^subway\b/i.test(String(name || '')) && !/americano/i.test(String(name || ''));
