const calculateValue = async (Q_prior, D_prior, x, t, p) => {
  try {
    let na = Q_prior / D_prior;

    let Q_new = Q_prior + x;

    let D = Math.round(Q_new / na);

    let r = Q_new / (t - p);

    let s = D / r;

    let na_new = (t - p) / s;

    const json = {};
    json.new_quantity = Q_new;
    json.new_order_size = D;
    json.rate_of_sale = r;
    json.new_step_size = s;
    json.new_number_of_steps_above = na_new;
    return json;
  } catch (e) {
    throw e;
  }
};
