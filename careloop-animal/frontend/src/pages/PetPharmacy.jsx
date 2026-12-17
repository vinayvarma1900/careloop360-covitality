import { API } from '../config/api'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../App.css'


function PetPharmacy() {
  const token = localStorage.getItem('token')

  const [products, setProducts] = useState([])
  const [pharmacies, setPharmacies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [cart, setCart] = useState([])
  const [cartMessage, setCartMessage] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [placingOrder, setPlacingOrder] = useState(false)
  const [orderMessage, setOrderMessage] = useState('')
  const [orders, setOrders] = useState([])
  const [showOrders, setShowOrders] = useState(false)
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    const loadData = async () => {
      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        }

        const [productResponse, pharmacyResponse] =
          await Promise.all([
            fetch(`${API}/pharmacy-products`, {
              headers,
              signal: controller.signal,
            }),
            fetch(`${API}/pharmacies`, {
              headers,
              signal: controller.signal,
            }),
          ])

        if (!productResponse.ok || !pharmacyResponse.ok) {
          throw new Error('Unable to load pharmacy catalogue.')
        }

        const [productData, pharmacyData] =
          await Promise.all([
            productResponse.json(),
            pharmacyResponse.json(),
          ])

        setProducts(productData)
        setPharmacies(pharmacyData)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    if (!token) {
      window.location.href = '/login'
      return
    }

    loadData()

    return () => controller.abort()
  }, [token])

  const categories = [
    'All',
    ...new Set(
      products.map(product => product.category).filter(Boolean)
    ),
  ]

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.productName
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesCategory =
      category === 'All' || product.category === category

    return matchesSearch && matchesCategory
  })

  const addToCart = product => {
  setCartMessage('')

  

  if (
    product.requiresPrescription !== false ||
    product.stockQuantity <= 0
  ) {
    setCartMessage('This product cannot be ordered.')
    return
  }

  if (
    cart.length > 0 &&
    cart[0].pharmacyId !== product.pharmacyId
  ) {
    setCartMessage(
      'Please order products from one pharmacy at a time.'
    )
    return
  }

  const existing = cart.find(
    item => item.productId === product.productId
  )

  if (existing) {
    if (existing.quantity >= product.stockQuantity) {
      setCartMessage('Maximum available stock reached.')
      return
    }

    setCart(previous =>
      previous.map(item =>
        item.productId === product.productId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    )
  } else {
    setCart(previous => [
      ...previous,
      { ...product, quantity: 1 },
    ])
  }

  setCartMessage(`${product.productName} added to cart.`)
}

const cartCount = cart.reduce(
  (total, item) => total + item.quantity,
  0
)

const updateQuantity = (productId, change) => {
  setCartMessage('')

  setCart(previous =>
    previous.map(item => {
      if (item.productId !== productId) {
        return item
      }

      const quantity = Math.max(
        1,
        Math.min(
          item.stockQuantity,
          item.quantity + change
        )
      )

      return { ...item, quantity }
    })
  )
}

const removeFromCart = productId => {
  setCart(previous =>
    previous.filter(
      item => item.productId !== productId
    )
  )

  setCartMessage('Product removed from cart.')
}

const cartTotal = cart.reduce(
  (total, item) =>
    total + Number(item.price) * item.quantity,
  0
)

const loadOrders = async () => {
  setOrdersLoading(true)
  setOrdersError('')

  try {
    const response = await fetch(
      `${API}/pharmacy-orders/mine`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    if (!response.ok) {
      throw new Error(
        `Unable to load orders (${response.status}).`
      )
    }

    setOrders(await response.json())
  } catch (err) {
    setOrdersError(err.message)
  } finally {
    setOrdersLoading(false)
  }
}

const toggleOrders = () => {
  if (!showOrders) {
    loadOrders()
  }

  setShowOrders(previous => !previous)
}

const placeOrder = async event => {
  event.preventDefault()
  setOrderMessage('')

  if (cart.length === 0) {
    setOrderMessage('Your cart is empty.')
    return
  }

  if (!deliveryAddress.trim()) {
    setOrderMessage('Please enter a delivery address.')
    return
  }

  setPlacingOrder(true)

  try {
    const response = await fetch(
      `${API}/pharmacy-orders`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pharmacyId: cart[0].pharmacyId,
          animalId: null,
          deliveryAddress: deliveryAddress.trim(),
          items: cart.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      }
    )

    if (!response.ok) {
      throw new Error(
        `Unable to place order (${response.status}).`
      )
    }

    const order = await response.json()

    setOrderMessage(
      `Order #${order.orderId} placed successfully!`
    )

    setCart([])
    setDeliveryAddress('')
    setCartMessage('')

    if (showOrders) {
      await loadOrders()
    }

    const productResponse = await fetch(
      `${API}/pharmacy-products`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    if (productResponse.ok) {
      setProducts(await productResponse.json())
    }
  } catch (err) {
    setOrderMessage(err.message)
  } finally {
    setPlacingOrder(false)
  }
}

  const formatPrice = amount =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount)

  return (
    <main className="animals-page pharmacy-page">
      <header className="animals-header">
        <div>
          <span className="eyebrow">
            ANIMAL360 PET CARE
          </span>

          <h1>Pet Pharmacy</h1>

          <p>
            Everyday essentials for healthier,
            happier companions.
          </p>
        </div>

        <Link
          to="/dashboard"
          className="secondary-button"
        >
          ← Dashboard
        </Link>
      </header>

      <section className="animals-content">
        <div className="animals-form-card">
          <h2>Explore products</h2>

          <button
            type="button"
            className="secondary-button"
            onClick={toggleOrders}
          >
            {showOrders ? 'Hide My Orders' : 'My Orders'}
          </button>

          <p>
            🛒 Shopping Cart: {cartCount} items
          </p>

          {cartMessage && (
            <p role="status">{cartMessage}</p>
          )}

          <p>
            Demonstration catalogue. No real payments
            or deliveries are processed.
          </p>

          <div className="pharmacy-filters">
            <input
              type="search"
              placeholder="Search pet products..."
              value={search}
              onChange={event =>
                setSearch(event.target.value)
              }
            />

            <select
              value={category}
              onChange={event =>
                setCategory(event.target.value)
              }
            >
              {categories.map(item => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showOrders && (
  <section className="animals-form-card pharmacy-orders">
    <h2>My Orders</h2>

    <p>Track your previous pharmacy orders.</p>

    <button
      type="button"
      className="secondary-button"
      onClick={loadOrders}
      disabled={ordersLoading}
    >
      Refresh orders
    </button>

    {ordersLoading && <p>Loading orders...</p>}

    {ordersError && (
      <p role="alert">{ordersError}</p>
    )}

    {!ordersLoading &&
      !ordersError &&
      orders.length === 0 && (
        <p>No orders placed yet.</p>
      )}

          {!ordersLoading &&
            !ordersError &&
            orders.map(order => (
              <article
                className="pharmacy-order-card"
                key={order.orderId}
              >
                <span className="eyebrow">
                  {order.orderStatus}
                </span>

                <h3>Order #{order.orderId}</h3>

                <p>
                  Ordered on:{' '}
                  {new Date(order.orderDate)
                    .toLocaleString('en-IN')}
                </p>

                <p>
                  Delivery address: {order.deliveryAddress}
                </p>

                <p>
                  Payment status: {order.paymentStatus}
                </p>

                <h2>
                  {formatPrice(order.totalAmount)}
                </h2>
              </article>
            ))}
        </section>
      )}

{cart.length > 0 && (
  <section className="animals-form-card pharmacy-cart">
    <h2>Your shopping cart</h2>

    {cart.map(item => (
      <div
        className="pharmacy-cart-item"
        key={item.productId}
      >
        <div>
          <h3>{item.productName}</h3>
          <p>{formatPrice(item.price)} per unit</p>
        </div>

        <div className="pharmacy-quantity">
          <button
            type="button"
            className="secondary-button"
            disabled={item.quantity <= 1}
            onClick={() =>
              updateQuantity(item.productId, -1)
            }
          >
            −
          </button>

          <strong>{item.quantity}</strong>

          <button
            type="button"
            className="secondary-button"
            disabled={
              item.quantity >= item.stockQuantity
            }
            onClick={() =>
              updateQuantity(item.productId, 1)
            }
          >
            +
          </button>
        </div>

                <strong>
                  {formatPrice(item.price * item.quantity)}
                </strong>

                <button
                  type="button"
                  className="pharmacy-remove-button"
                  onClick={() =>
                    removeFromCart(item.productId)
                  }
                >
                  Remove
                </button>
              </div>
            ))}

            <div className="pharmacy-cart-total">
              <h3>Total amount</h3>
              <h2>{formatPrice(cartTotal)}</h2>
            </div>

                        <form
              className="pharmacy-checkout"
              onSubmit={placeOrder}
            >
              <h3>Delivery details</h3>

              <label htmlFor="deliveryAddress">
                Delivery address
              </label>

              <textarea
                id="deliveryAddress"
                placeholder="Enter your delivery address"
                value={deliveryAddress}
                onChange={event =>
                  setDeliveryAddress(event.target.value)
                }
                rows={3}
                required
                disabled={placingOrder}
              />

              <p>
                Demo order only. No payment will be collected.
              </p>

              <button
                type="submit"
                className="primary-button"
                disabled={placingOrder}
              >
                {placingOrder
                  ? 'Placing order...'
                  : `Place order — ${formatPrice(cartTotal)}`}
              </button>
            </form>

          </section>
        )}

        {orderMessage && (
        <p role="status" className="pharmacy-order-message">
          {orderMessage}
        </p>
        )} 

        {loading && <p>Loading products...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && (
          <>
            <h2>Available products</h2>

            <p>
              {filteredProducts.length} products found
            </p>

            <div className="animals-grid">
              {filteredProducts.map(product => {
                const pharmacy = pharmacies.find(
                  item =>
                    item.pharmacyId === product.pharmacyId
                )

                return (
                  <article
                    className="animal-profile-card"
                    key={product.productId}
                  >
                    <span className="eyebrow">
                      {product.category || 'Pet Care'}
                    </span>

                    <h3>{product.productName}</h3>

                    <p>{product.description}</p>

                    <p>
                      {pharmacy?.businessName ||
                        'Demo Pharmacy'}
                    </p>

                    <h2>{formatPrice(product.price)}</h2>

                    <p>
                      {product.stockQuantity > 0
                        ? `${product.stockQuantity} in stock`
                        : 'Out of stock'}
                    </p>

                    {product.requiresPrescription !== false ? (
                      <button
                        className="secondary-button"
                        disabled
                      >
                        Prescription required
                      </button>
                    ) : (
                      <button
                        className="primary-button"
                        disabled={product.stockQuantity <= 0}
                        onClick={() => addToCart(product)}
                      >
                        {product.stockQuantity > 0
                          ? 'Add to Cart'
                          : 'Out of stock'}
                      </button>
                    )}
                  </article>
                )
              })}
            </div>

            {filteredProducts.length === 0 && (
              <p>No matching products found.</p>
            )}
          </>
        )}
      </section>
    </main>
  )
}

export default PetPharmacy