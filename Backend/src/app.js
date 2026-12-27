import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import routes from "./routes/index.js";
import mcpRouter from "./mcp/mcpServer.js";
import { errorHandler, notFound } from "./middlewares/error.middleware.js";


const app = express();

app.set("trust proxy", 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use("/mcp", mcpRouter);
app.use("/", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
