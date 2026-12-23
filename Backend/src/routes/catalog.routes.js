import { Router } from "express";
import {
  getRestaurantMenu,
  listDishes,
  listRestaurants,
} from "../controllers/catalog.controller.js";

const router = Router();

router.get("/restaurants", listRestaurants);
router.get("/restaurants/:id/menu", getRestaurantMenu);
router.get("/dishes", listDishes);

export default router;
