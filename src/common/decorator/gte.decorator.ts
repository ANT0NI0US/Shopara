import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from "class-validator";

@ValidatorConstraint({ name: "GTEConstraintName", async: false })
export class GTEConstraint implements ValidatorConstraintInterface {
  // validate(currentValue: string, validationArguments: ValidationArguments) {
  //   return (
  //     currentValue >=
  //     (validationArguments.object as Record<string, any>)[
  //       validationArguments.constraints[0]
  //     ]
  //   );
  // }

  validate(currentValue: number, validationArguments: ValidationArguments) {
    const other = (validationArguments.object as Record<string, any>)[
      validationArguments.constraints[0]
    ];
    // CHANGED: nothing to compare with (update without originalPrice): the service checks it
    return other === undefined || currentValue >= other;
  }
  defaultMessage(validationArguments?: ValidationArguments): string {
    return `${validationArguments?.property} less than ${validationArguments?.constraints[0]}`;
  }
}

export function IsGTE(property: string, validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: "IsGTEWith",
      target: object.constructor,
      propertyName: propertyName,
      constraints: [property],
      options: validationOptions,
      validator: GTEConstraint,
    });
  };
}
