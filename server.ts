import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin
const firebaseConfigPath = path.join(__dirname, "firebase-applet-config.json");
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf-8"));

const adminApp = initializeApp({
  projectId: firebaseConfig.projectId,
});

const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // WhatsApp Webhook Endpoint
  app.post("/api/whatsapp/webhook", async (req, res) => {
    const { From, Body, ProfileName } = req.body;
    
    console.log(`[WhatsApp] Received from ${From} (${ProfileName}): ${Body}`);

    try {
      const response = await processWhatsAppMessage(Body, From, ProfileName);
      res.json({ status: "success", reply: response });
    } catch (error) {
      console.error("Error processing WhatsApp message:", error);
      res.status(500).json({ status: "error", message: "Failed to process message" });
    }
  });

  // AI Agent Logic
  async function processWhatsAppMessage(message: string, from: string, name: string) {
    const model = "gemini-3-flash-preview";
    
    const tools = [
      {
        functionDeclarations: [
          {
            name: "searchTravels",
            description: "Search for available travels between source and destination",
            parameters: {
              type: Type.OBJECT,
              properties: {
                source: { type: Type.STRING, description: "Starting point" },
                destination: { type: Type.STRING, description: "Ending point" },
              },
              required: ["source", "destination"],
            },
          },
          {
            name: "bookSeat",
            description: "Book a seat on a specific travel",
            parameters: {
              type: Type.OBJECT,
              properties: {
                tripId: { type: Type.STRING, description: "The ID of the travel" },
                seatNumber: { type: Type.NUMBER, description: "The seat number to book" },
                passengerName: { type: Type.STRING, description: "Name of the passenger" },
                passengerPhone: { type: Type.STRING, description: "Phone number of the passenger" },
              },
              required: ["tripId", "seatNumber", "passengerName", "passengerPhone"],
            },
          },
          {
            name: "getTravelDetails",
            description: "Get detailed information about a specific travel",
            parameters: {
              type: Type.OBJECT,
              properties: {
                tripId: { type: Type.STRING, description: "The ID of the travel" },
              },
              required: ["tripId"],
            },
          }
        ],
      },
    ];

    const chat = ai.chats.create({
      model,
      config: {
        systemInstruction: `You are the Sawari WhatsApp AI Agent. Your goal is to help customers find and book travels in Pakistan. 
        Be polite, helpful, and use Urdu where appropriate. 
        When a customer asks for a travel, search for it. 
        When they want to book, ask for their name and seat preference if not provided. 
        Always confirm the booking details. 
        The customer's phone number is ${from} and their name is ${name}.`,
        tools,
      },
    });

    let result = await chat.sendMessage({ message });
    
    // Handle function calls
    while (result.functionCalls) {
      const toolResults = [];
      for (const call of result.functionCalls) {
        if (call.name === "searchTravels") {
          const { source, destination } = call.args as any;
          const tripsSnapshot = await db.collection("trips")
            .where("source", "==", source)
            .where("destination", "==", destination)
            .where("status", "==", "ongoing")
            .get();
          
          const trips = tripsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          toolResults.push({ name: call.name, response: { trips }, id: call.id });
        } else if (call.name === "bookSeat") {
          const { tripId, seatNumber, passengerName, passengerPhone } = call.args as any;
          
          // Check if seat is already booked
          const bookingSnapshot = await db.collection("bookings")
            .where("tripId", "==", tripId)
            .where("seatNumber", "==", seatNumber)
            .where("status", "==", "confirmed")
            .get();
          
          if (!bookingSnapshot.empty) {
            toolResults.push({ name: call.name, response: { status: "error", message: "Seat already booked" }, id: call.id });
          } else {
            const bookingRef = await db.collection("bookings").add({
              tripId,
              seatNumber,
              passengerName,
              passengerPhone,
              status: "confirmed",
              bookingType: "whatsapp",
              createdAt: FieldValue.serverTimestamp(),
            });
            
            // Add notification for driver/kalindar
            const tripDoc = await db.collection("trips").doc(tripId).get();
            const tripData = tripDoc.data();
            if (tripData) {
              const notificationData = {
                title: "New WhatsApp Booking",
                message: `New booking from ${passengerName} for seat ${seatNumber}`,
                type: "booking",
                tripId,
                createdAt: FieldValue.serverTimestamp(),
                read: false
              };

              if (tripData.driverId) {
                await db.collection("notifications").add({
                  ...notificationData,
                  userId: tripData.driverId,
                });
              }
              if (tripData.kalindarId) {
                await db.collection("notifications").add({
                  ...notificationData,
                  userId: tripData.kalindarId,
                });
              }
            }
            
            toolResults.push({ name: call.name, response: { status: "success", bookingId: bookingRef.id }, id: call.id });
          }
        } else if (call.name === "getTravelDetails") {
          const { tripId } = call.args as any;
          const tripDoc = await db.collection("trips").doc(tripId).get();
          toolResults.push({ name: call.name, response: { trip: tripDoc.data() }, id: call.id });
        }
      }
      
      result = await chat.sendMessage({
        message: toolResults.map(r => JSON.stringify(r)).join("\n"),
      });
    }

    return result.text;
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
