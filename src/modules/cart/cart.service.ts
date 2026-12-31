import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nService } from "@nestjs/i18n";
import { ICart } from "../../common/interface/cart.interface.js";
import { CartRepository } from "../../common/repository/cart.repository.js";
import { ProductRepository } from "../../common/repository/product.repository.js";
import { HProduct } from "../../model/product.model.js";
import { HUser } from "../../model/user.model.js";
import { CreateCartDto, RemoveItemsDto } from "./cart.dto.js";

@Injectable()
export class CartService {
  constructor(
    private readonly _cartRepository: CartRepository,
    private readonly _productRepository: ProductRepository,
    private readonly _i18n: I18nService,
  ) {}

  private async _checkProductStock({
    productId,
    quantity,
  }: {
    productId: string;
    quantity: number;
  }): Promise<{ product: HProduct; finalQuantity: number }> {
    quantity = quantity > 0 ? quantity : 1;
    const product = await this._productRepository.findOne({
      filter: { _id: productId },
    });

    if (!product) {
      throw new NotFoundException(this._i18n.t("cart.errors.productNotFound"));
    }

    if (product.stock < quantity) {
      throw new BadRequestException(
        this._i18n.t("cart.errors.insufficientStock", {
          args: { stock: product.stock },
        }),
      );
    }

    return { product, finalQuantity: quantity };
  }

  async addToCart({
    body,
    user,
  }: {
    body: CreateCartDto;
    user: HUser;
  }): Promise<ICart> {
    let { productId, quantity } = body;
    let cart = await this._cartRepository.findOne({
      filter: { userId: user._id },
    });

    if (!cart) {
      const { product, finalQuantity } = await this._checkProductStock({
        productId,
        quantity,
      });

      cart = await this._cartRepository.createOne({
        data: {
          userId: user._id,
          products: [{ productId: product._id, quantity: finalQuantity }],
        },
      });

      return cart.toJSON();
    }

    let match: boolean = false;
    for (const item of cart.products) {
      if (item.productId.toString() == productId) {
        const { finalQuantity } = await this._checkProductStock({
          productId,
          quantity: item.quantity + quantity,
        });

        item.quantity = finalQuantity;

        match = true;
        break;
      }
    }

    if (!match) {
      const { product, finalQuantity } = await this._checkProductStock({
        productId,
        quantity,
      });

      cart.products.push({ productId: product._id, quantity: finalQuantity });
    }

    await cart.save();

    return cart.toJSON();
  }

  async removeCart({ user }: { user: HUser }) {
    const cart = await this._cartRepository.findOneAndDelete({
      filter: { userId: user._id },
    });

    if (!cart) {
      throw new NotFoundException(this._i18n.t("cart.errors.notFound"));
    }
  }

  async removeItemsFromCart({
    body,
    user,
  }: {
    body: RemoveItemsDto;
    user: HUser;
  }): Promise<ICart> {
    const { productIds = [] } = body;

    const cart = await this._cartRepository.findOneAndUpdate({
      filter: { userId: user._id },
      update: {
        $pull: { products: { productId: { $in: productIds } } },
      },
    });

    if (!cart) {
      throw new NotFoundException(this._i18n.t("cart.errors.notFound"));
    }

    return cart.toJSON();
  }

  async findOne({ user }: { user: HUser }): Promise<ICart> {
    const cart = await this._cartRepository.findOne({
      filter: { userId: user._id },
      options: {
        populate: [{ path: "products.productId", select: "-notifyUsers" }],
      },
    });

    if (!cart) {
      throw new NotFoundException(this._i18n.t("cart.errors.notFound"));
    }
    return cart.toJSON();
  }
}
