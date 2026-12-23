using MiniStore.Api.Models;

namespace MiniStore.Api.Services;

public interface IProductService
{
    IReadOnlyList<Product> GetAll();
    Product? GetById(int id);
}

/// <summary>
/// Holds the product catalog in memory. In a real shop this would read a database.
/// Image paths are relative ("images/...") so they also work under a sub-path
/// such as https://user.github.io/MiniStore/.
/// </summary>
public class ProductService : IProductService
{
    private static readonly IReadOnlyList<Product> Products = new List<Product>
    {
        new(1, "Coffee Mug", "A sturdy ceramic mug for your morning coffee.", 9.99m, "images/mug.svg"),
        new(2, "Notebook", "Hardcover notebook with 200 dotted pages.", 12.50m, "images/notebook.svg"),
        new(3, "Backpack", "Water-resistant backpack with a laptop pocket.", 49.90m, "images/backpack.svg"),
        new(4, "Headphones", "Comfortable over-ear wired headphones.", 34.00m, "images/headphones.svg"),
        new(5, "Desk Lamp", "Adjustable LED lamp with warm light.", 24.75m, "images/lamp.svg"),
        new(6, "Water Bottle", "Insulated steel bottle, keeps drinks cold for 24h.", 15.00m, "images/bottle.svg"),
    };

    public IReadOnlyList<Product> GetAll() => Products;

    public Product? GetById(int id) => Products.FirstOrDefault(p => p.Id == id);
}
