import { ArrayNotEmpty, IsArray, IsInt } from "class-validator";
import { ICartProduct } from "../../common/interface/cart.interface.js";
import { IsIdField, ToUniqueArray } from "../../common/validation.js";

export class CreateCartDto implements ICartProduct {
  @IsIdField("product")
  productId: string;

  @IsInt()
  quantity: number;
}

export class RemoveItemsDto {
  @ToUniqueArray()
  @IsIdField("product", { each: true })
  @IsArray()
  @ArrayNotEmpty()
  productIds: string[];
}
