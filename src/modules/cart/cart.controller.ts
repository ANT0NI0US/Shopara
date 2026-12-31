import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { User } from "../../common/decorator/user.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication/authentication.guard.js";
import { ICart } from "../../common/interface/cart.interface.js";
import { IResponse } from "../../common/interface/response.interface.js";
import type { HUser } from "../../model/user.model.js";
import { CreateCartDto, RemoveItemsDto } from "./cart.dto.js";
import { CartService } from "./cart.service.js";

@UseGuards(AuthenticationGuard)
@Controller("cart")
export class CartController {
  constructor(
    private readonly cartService: CartService,
    private readonly _i18n: I18nService,
  ) {}

  @Post()
  async addToCart(
    @Body() body: CreateCartDto,
    @User() user: HUser,
  ): Promise<IResponse<ICart>> {
    const cart = await this.cartService.addToCart({ body, user });
    return { message: this._i18n.t("cart.success.added"), data: cart };
  }

  @Delete()
  async removeCart(@User() user: HUser): Promise<IResponse> {
    await this.cartService.removeCart({ user });
    return { message: this._i18n.t("cart.success.cleared") };
  }

  @Patch("remove-items")
  async removeItemsFromCart(
    @Body() body: RemoveItemsDto,
    @User() user: HUser,
  ): Promise<IResponse> {
    await this.cartService.removeItemsFromCart({ user, body });
    return { message: this._i18n.t("cart.success.itemsRemoved") };
  }

  @Get()
  async findOne(@User() user: HUser): Promise<IResponse<ICart>> {
    const cart = await this.cartService.findOne({ user });
    return { message: this._i18n.t("cart.success.retrieved"), data: cart };
  }
}
