import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from "class-validator";

@ValidatorConstraint({ name: "IsAfter", async: false })
export class AfterConstraint implements ValidatorConstraintInterface {
  validate(currentValue: Date, validationArguments: ValidationArguments) {
    const other = (validationArguments.object as Record<string, any>)[
      validationArguments.constraints[0]
    ];

    return (
      other === undefined ||
      new Date(currentValue).getTime() > new Date(other).getTime()
    );
  }

  defaultMessage(validationArguments?: ValidationArguments): string {
    return `${validationArguments?.property} must be after ${validationArguments?.constraints[0]}`;
  }
}

export function IsAfter(
  property: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: "IsAfter",
      target: object.constructor,
      propertyName: propertyName,
      constraints: [property],
      options: validationOptions,
      validator: AfterConstraint,
    });
  };
}
