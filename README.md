# KwentaWise

A web-based business cost, pricing, and profit calculator for micro enterprises.

KwentaWise helps small business owners in San Francisco, Agusan del Sur add up what one product really costs, choose a fair selling price, and see their monthly profit and break-even point before they sell.

## Modules

- **Log in and registration:** create an account with your name, business name, email and password, or try the app with sample data. Accounts are kept in this browser; only a salted SHA-256 hash of each password is stored.
- **Dashboard:** expected monthly sales, monthly product profit, monthly expenses and net monthly profit, a money-flow bar, one suggested change and a searchable, sortable price board.
- **Products:** enter one batch: ingredients and materials, labor, packaging per piece, pieces per batch, markup and expected monthly sales. The price and the full breakdown update as you type. Search and filter by category.
- **Ingredients and materials:** list each item the way you buy it (1 kg of rice flour for ₱70). KwentaWise works out the cost per unit, and every product that uses the item updates when its price changes. Shows monthly spending per item.
- **Monthly expenses:** add, edit and delete expenses with a category. Search and filter, with each expense's share of the total.
- **Break-even:** pieces of each product to sell each month to cover the monthly expenses, per day and step by step.
- **Settings:** business name, markup for new products, selling days per month, rounding of prices, reset to the sample data or start with empty records.

Every add, edit and delete is validated, deletes ask for confirmation and can be undone, and each change shows a notification.

## Formulas

```
Total batch cost        = ingredients + labor + packaging (packaging per piece × pieces)
Cost per piece          = total batch cost ÷ pieces per batch
Selling price           = cost per piece + markup (markup % of the cost), rounded up to the next peso
Profit per piece        = selling price − cost per piece
Monthly product profit  = profit per piece × expected monthly sales
Net monthly profit      = total monthly product profit − monthly expenses
Break-even quantity     = monthly expenses ÷ profit per piece, rounded up
Ingredient cost         = amount used × (price paid ÷ amount bought)
```

Rounding up to the next peso can be turned off in Settings.

The sample data matches the project proposal: ₱36,750 expected sales, ₱2,850 monthly expenses, ₱9,480 net monthly profit, and banana cue at ₱12.00 cost, ₱18 price and 475 pieces to break even.

## Built with

HTML5, CSS3 and plain JavaScript. No frameworks, no build step and no server. Data is saved in the browser (localStorage), so the app works offline. SQLite is planned for a future data-driven version.

## Run it

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 5510
```

Then open http://127.0.0.1:5510/. Choose **Try it with sample data** on the log-in page to start with example products.

## Files

```
index.html          landing page
login.html          log in and registration
app.html            the application (all six modules and settings)
css/fonts.css       bundled fonts
css/site.css        landing and log-in styles
css/style.css       application layout and design
css/components.css  key figures, toolbars, dialogs, notifications, new pages
js/core.js          formulas, sample data, storage, accounts and session
js/ui.js            element builder, notifications, dialogs, form validation
js/login.js         log in and registration
js/pages/*.js       one file per module
js/app.js           navigation, sidebar and start-up
```

## Project

First-year BSIT startup project, St. Francis Xavier College, San Francisco, Agusan del Sur.
