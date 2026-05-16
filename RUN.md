# How to Run "Track My Train"

Follow these steps to get the project up and running on your local machine.

## 1. Prerequisites
- **Node.js** installed.
- **MongoDB** installed and running locally on port `27017` (or provide a `MONGODB_URI` in `.env`).

## 2. Setup & Installation

### Install Root Dependencies
```bash
npm install
```

### Install Frontend Dependencies
```bash
cd frontend
npm install
cd ..
```

## 3. Database Seeding
Initialize the database with the Trichy-Thanjavur route and train data:
```bash
node backend/src/seed.js
```

## 4. Run the Application
You can run both the backend and frontend simultaneously using a single command:
```bash
npm run dev
```

### Accessing the Website:
- **Frontend**: [http://localhost:5173](http://localhost:5173) (or the port shown in your terminal).
- **Backend API**: [http://localhost:5000](http://localhost:5000).

## 5. Usage Example
1. Open the website.
2. In the search bar:
   - **Source**: Type `TPJ` (Tiruchirappalli)
   - **Destination**: Type `TJ` (Thanjavur)
3. Click the search icon.
4. Select a train from the list to view the **Live Intelligence Dashboard**.
5. Observe the **Crossing Predictor** on the right side, showing where the opposite train will meet.
