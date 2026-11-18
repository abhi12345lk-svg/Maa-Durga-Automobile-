# 🚗 Maa Durga Automobile — Dealership Management System

A comprehensive **Automobile Showroom & Dealership Management System** built with **React + Vite**, **Node.js + Express**, and **MongoDB Atlas**.

---

## 🌟 Modules Included

- **Executive Dashboard** & Live KPIs
- **Vehicles & Fleet Inventory**
- **Customers / CRM** & **Enquiries / Leads**
- **Pro-Forma Quotations**, **Sales & Invoices**, & **Receipts**
- **Test Drives**, **PDI Certification**, & **Warranties**
- **Finance / EMI Calculator** & **Paper Finance**
- **Spare Parts & Inventory** & **Factory Procurement**
- **Service & Workshop Job Cards** & **Appointments**
- **Staff Directory**, **Payroll**, & **Expenses**
- **Financial Reports** & **Showroom Settings**

---

## 🚀 Quick Start

### 1. Environment Variables
Create `server/.env` (or configure in Vercel Project Settings):
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/maa_durga_automobile?retryWrites=true&w=majority
JWT_SECRET=<your_random_jwt_secret>
PORT=5000
NODE_ENV=development
```

### 2. Run Locally
```bash
# Backend
cd server && npm install && npm run dev

# Frontend
cd client && npm install && npm run dev
```

---

## 🔐 Default Admin Login (First-Time Blank DB)
- **Username**: `admin`
- **Password**: `admin123`
(Change password / update Showroom Settings after first login.)
